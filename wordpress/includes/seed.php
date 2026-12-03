<?php

namespace Rivington\Headless;

const IMPORT_LOCK = 'rivington_headless_import_lock';

function validate_import(array $definitions, ?string $assets_dir, bool $isolate_slugs = false): void {
    foreach ($definitions as $source => $definition) {
        $existing = import_existing_page($source);
        if ($existing && get_post_meta($existing, SEED_COMPLETE_META, true)) {
            continue;
        }
        if (!$existing) {
            available_import_slug($definition, $isolate_slugs);
        }
        if (!valid_path($definition['path'])) {
            throw new \RuntimeException('Invalid frontend route in content-seed.json: ' . $definition['path']);
        }
        $keys = [];
        foreach ($definition['fields'] as $field) {
            if (!preg_match('/^[a-z0-9_]+$/D', $field['key']) || isset($keys[$field['key']])) {
                throw new \RuntimeException('Invalid or duplicate field key in ' . $source . ': ' . $field['key']);
            }
            $keys[$field['key']] = true;
            if ($assets_dir !== null && $field['type'] === 'image' && $field['value'] !== '') {
                import_asset_path($assets_dir, $field['value']);
            }
        }
    }
}

function import_slug(array $definition): string {
    return $definition['path'] === '/' ? 'rivington-home' : basename($definition['path']);
}

function available_import_slug(array $definition, bool $isolate_slugs): string {
    $slug = import_slug($definition);
    $conflicting = get_page_by_path($slug, OBJECT, 'page');
    if (!$conflicting) {
        return $slug;
    }
    if (!$isolate_slugs || page_path($conflicting) === $definition['path']) {
        throw new \RuntimeException(sprintf('WordPress slug "%s" is used by page %d. Reconcile the collision or use a separate WordPress draft slug if the existing page is outside this frontend.', $slug, $conflicting->ID));
    }
    $slug = 'rivington-headless-' . $definition['sourceKey'];
    if (get_page_by_path($slug, OBJECT, 'page')) {
        throw new \RuntimeException('The separate WordPress slug ' . $slug . ' is also in use.');
    }
    return $slug;
}

function import_existing_page(string $source): int {
    $ids = get_posts([
        'post_type' => 'page',
        'post_status' => array_keys(get_post_stati()),
        'posts_per_page' => 2,
        'fields' => 'ids',
        'meta_key' => SOURCE_META,
        'meta_value' => $source,
    ]);
    if (count($ids) > 1) {
        throw new \RuntimeException('More than one page claims the source key ' . $source . '.');
    }
    if ($ids && get_post_status($ids[0]) === 'trash') {
        throw new \RuntimeException('Restore the trashed page before importing source key ' . $source . '.');
    }
    return (int) ($ids[0] ?? 0);
}

function load_media_tools(): void {
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';
}

function write_import(array $definitions, ?string $assets_dir, bool $publish, bool $isolate_slugs = false, ?callable $log = null): void {
    load_media_tools();

    $attachments = [];
    $imported = [];
    foreach ($definitions as $source => $definition) {
        $id = import_existing_page($source);
        if ($id && get_post_meta($id, SEED_COMPLETE_META, true)) {
            if ($log) {
                $log(sprintf('Skipping existing page %s (ID %d).', $source, $id));
            }
            continue;
        }
        if (!$id) {
            $slug = available_import_slug($definition, $isolate_slugs);
            $meta = [SOURCE_META => $source];
            if ($slug !== import_slug($definition)) {
                $meta[ISOLATED_SLUG_META] = $slug;
            }
            $created = wp_insert_post(wp_slash([
                'post_type' => 'page',
                'post_status' => 'draft',
                'post_title' => $definition['title'],
                'post_excerpt' => $definition['description'],
                'post_name' => $slug,
                'meta_input' => $meta,
            ]), true);
            if (is_wp_error($created) || !$created) {
                throw new \RuntimeException('Could not create the ' . $source . ' page.');
            }
            $id = $created;
        }

        foreach ($definition['fields'] as $slot) {
            $name = field_name($slot['key']);
            $value = $slot['value'];
            if ($slot['type'] === 'image') {
                if (!metadata_exists('post', $id, $name)) {
                    $attachment = $value === '' ? 0 : ($attachments[$value] ??= import_attachment($assets_dir, $slot));
                    import_field($source, $slot['key'], $id, $name, $attachment);
                }
                if (!metadata_exists('post', $id, $name . '_alt_override') && !empty($slot['alt'])) {
                    import_field($source, '#alt:' . $slot['key'], $id, $name . '_alt_override', $slot['alt']);
                }
            } elseif (!metadata_exists('post', $id, $name)) {
                import_field($source, $slot['key'], $id, $name, $value);
            }
        }
        $imported[$id] = $source;
        if ($log) {
            $log(sprintf('Imported fields for %s (ID %d).', $source, $id));
        }
    }

    foreach ($imported as $id => $source) {
        if ($publish) {
            $updated = wp_update_post(['ID' => $id, 'post_status' => 'publish'], true);
            if (is_wp_error($updated) || !$updated) {
                throw new \RuntimeException('Could not publish ' . $source . '.');
            }
        }
        update_post_meta($id, SEED_COMPLETE_META, '1');
    }
}

function import_field(string $source, string $key, int $id, string $name, int|string $value): void {
    update_field(field_key($source, $key), is_string($value) ? wp_slash($value) : $value, $id);
    if (!metadata_exists('post', $id, $name)) {
        throw new \RuntimeException(sprintf('Could not save ACF field %s on page %d. Confirm the active ACF version and field definition.', $name, $id));
    }
}

function import_asset_path(string $assets_dir, string $url_path): string {
    if (!str_starts_with($url_path, '/assets/')) {
        throw new \RuntimeException('Seed image is outside the assets directory: ' . $url_path);
    }
    $relative = rawurldecode(substr($url_path, strlen('/assets/')));
    $path = realpath($assets_dir . DIRECTORY_SEPARATOR . $relative);
    if (!$path || !str_starts_with($path, $assets_dir . DIRECTORY_SEPARATOR) || !is_file($path) || !is_readable($path)) {
        throw new \RuntimeException('Missing seed image: ' . $url_path);
    }
    return $path;
}

function imported_attachment_id(string $asset): int {
    $ids = get_posts([
        'post_type' => 'attachment',
        'post_status' => 'inherit',
        'posts_per_page' => 1,
        'fields' => 'ids',
        'meta_key' => ASSET_PATH_META,
        'meta_value' => $asset,
    ]);
    return (int) ($ids[0] ?? 0);
}

function import_attachment(?string $assets_dir, array $slot): int {
    $asset = $slot['value'];
    $id = imported_attachment_id($asset);
    if ($id) {
        return $id;
    }
    if ($assets_dir === null) {
        throw new \RuntimeException('Upload the required image before creating drafts: ' . $asset);
    }

    $path = import_asset_path($assets_dir, $asset);
    $temp = wp_tempnam(basename($path));
    if (!$temp || !copy($path, $temp)) {
        if ($temp) {
            wp_delete_file($temp);
        }
        throw new \RuntimeException('Could not prepare the image for import: ' . $asset);
    }

    return finish_attachment($temp, basename($path), $asset, $slot['alt'] ?? '');
}

function finish_attachment(string $temp, string $filename, string $asset, string $alt): int {
    $id = media_handle_sideload(['name' => $filename, 'tmp_name' => $temp, 'error' => 0], 0, null, [
        'meta_input' => [ASSET_PATH_META => $asset, '_wp_attachment_image_alt' => sanitize_text_field($alt)],
    ]);
    if (is_wp_error($id)) {
        wp_delete_file($temp);
        throw new \RuntimeException('Could not import image ' . $asset . ': ' . $id->get_error_message());
    }
    return $id;
}
