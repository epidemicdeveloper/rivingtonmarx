<?php

namespace Rivington\Headless;

const IMPORT_ADMIN_PAGE = 'rivington-headless-import';
const MAX_ASSET_ARCHIVE_BYTES = 16 * 1024 * 1024;
const MAX_ASSET_ENTRIES = 10;

add_action('admin_menu', __NAMESPACE__ . '\\add_import_screen');
add_action('wp_ajax_rivington_seed_import', __NAMESPACE__ . '\\handle_import_request');
add_action('admin_post_rivington_save_settings', __NAMESPACE__ . '\\save_integration_settings');

function add_import_screen(): void {
    $screen = add_management_page('Rivington Import', 'Rivington Import', 'manage_options', IMPORT_ADMIN_PAGE, __NAMESPACE__ . '\\render_import_screen');
    if ($screen) {
        add_action('admin_enqueue_scripts', static function (string $current) use ($screen): void {
            if ($current === $screen) {
                wp_enqueue_script('rivington-seed-import', plugins_url('admin-import.js', dirname(__DIR__) . '/rivington-headless.php'), [], '1.0.0', true);
            }
        });
    }
}

function render_import_screen(): void {
    $max = min(wp_max_upload_size(), MAX_ASSET_ARCHIVE_BYTES);
    ?>
    <div class="wrap">
        <h1>Rivington Marx content import</h1>
        <p>Check this WordPress site and upload the approved Studio 10 images. This import creates new draft pages.</p>
        <form id="rivington-import" data-endpoint="<?php echo esc_url(admin_url('admin-ajax.php')); ?>" data-limit="<?php echo esc_attr((string) $max); ?>">
            <?php wp_nonce_field('rivington_seed_import', 'rivington_import_nonce', false); ?>
            <p><label><input type="checkbox" name="isolate"> Use separate WordPress draft slugs where existing pages use an approved slug</label></p>
            <p><button class="button" type="button" data-step="check">Check existing pages and media</button></p>
            <p><label for="rivington-asset-archives">Approved image archives, up to <?php echo esc_html(size_format($max)); ?> each</label></p>
            <input id="rivington-asset-archives" name="archives" type="file" accept=".zip,application/zip" multiple>
            <p><button class="button" type="button" data-step="upload">Import selected image archives</button></p>
            <p><button class="button button-primary" type="button" data-step="pages">Create draft pages</button></p>
            <div data-log role="log" aria-live="polite"></div>
        </form>
        <hr>
        <h2>Frontend connection</h2>
        <?php $status = sanitize_key($_GET['rivington_settings'] ?? ''); ?>
        <?php if ($status === 'saved') : ?>
            <div class="notice notice-success inline"><p>Frontend connection settings saved.</p></div>
        <?php endif; ?>
        <p>Environment variables and server constants take precedence over these settings.</p>
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
            <input type="hidden" name="action" value="rivington_save_settings">
            <?php wp_nonce_field('rivington_save_settings'); ?>
            <p><label for="rivington-frontend">HTTPS frontend origin</label><br>
                <input class="regular-text" id="rivington-frontend" name="frontend" type="url" value="<?php echo esc_attr(frontend_url()); ?>"></p>
            <?php foreach (['webhook' => 'Revalidation secret', 'preview' => 'Preview secret'] as $key => $label) : ?>
                <p><label for="rivington-<?php echo esc_attr($key); ?>"><?php echo esc_html($label); ?></label><br>
                    <input class="regular-text" id="rivington-<?php echo esc_attr($key); ?>" name="<?php echo esc_attr($key); ?>" type="password" autocomplete="new-password" placeholder="<?php echo esc_attr(strlen(configured_value($key)) >= 32 ? 'Saved. Leave empty to keep.' : 'Enter at least 32 characters.'); ?>"></p>
            <?php endforeach; ?>
            <?php submit_button('Save frontend connection'); ?>
        </form>
    </div>
    <?php
}

function save_integration_settings(): void {
    if (!current_user_can('manage_options')) {
        wp_die('You do not have permission to configure this integration.', '', ['response' => 403]);
    }
    check_admin_referer('rivington_save_settings');
    $settings = get_option(CONFIG_OPTION, []);
    $frontend = trim((string) wp_unslash($_POST['frontend'] ?? ''));
    $settings['frontend'] = valid_frontend_origin($frontend);
    if ($frontend !== '' && $settings['frontend'] === '') {
        wp_die('Enter a complete HTTPS origin without a path.', '', ['response' => 400, 'back_link' => true]);
    }

    try {
        foreach (['webhook', 'preview'] as $key) {
            $secret = (string) wp_unslash($_POST[$key] ?? '');
            if ($secret === '') {
                continue;
            }
            if (strlen($secret) < 32 || strlen($secret) > 512 || trim($secret) !== $secret) {
                throw new \RuntimeException('Use a secret with 32 to 512 characters and no surrounding whitespace.');
            }
            $settings[$key] = seal_secret($secret);
        }
    } catch (\RuntimeException $error) {
        wp_die(esc_html($error->getMessage()), '', ['response' => 400, 'back_link' => true]);
    }

    update_option(CONFIG_OPTION, $settings, false);
    wp_safe_redirect(add_query_arg(['page' => IMPORT_ADMIN_PAGE, 'rivington_settings' => 'saved'], admin_url('tools.php')));
    exit;
}

function handle_import_request(): void {
    check_ajax_referer('rivington_seed_import', 'nonce');
    if (!current_user_can('manage_options') || !current_user_can('edit_pages') || !current_user_can('upload_files')) {
        wp_send_json_error(['message' => 'You do not have permission to import this content.'], 403);
    }
    if (!function_exists('update_field')) {
        wp_send_json_error(['message' => 'Activate Advanced Custom Fields before importing.'], 400);
    }
    $step = sanitize_key($_POST['step'] ?? '');
    if (!in_array($step, ['check', 'upload', 'pages'], true)) {
        wp_send_json_error(['message' => 'Unknown import action.'], 400);
    }

    $isolate = ($_POST['isolate'] ?? '') === '1';
    $definitions = content_definitions();
    $lock = false;
    try {
        $manifest = asset_manifest();
        if (!$definitions) {
            throw new \RuntimeException('The plugin package is missing content-seed.json.');
        }
        if ($step !== 'check') {
            $lock = add_option(IMPORT_LOCK, (string) time(), '', false);
            if (!$lock) {
                throw new \RuntimeException('An import is already running. Wait for it to finish before retrying.');
            }
        }
        validate_import($definitions, null, $isolate);

        if ($step === 'upload') {
            $result = import_asset_archive($_FILES['archive'] ?? [], $manifest);
        } elseif ($step === 'pages') {
            $result = import_next_admin_page($definitions, $manifest, $isolate);
        } else {
            $existing = count_imported_assets($manifest);
            $result = ['message' => sprintf('Preflight passed. Found %d of %d approved images in the Media Library.', $existing, count($manifest))];
        }
    } catch (\RuntimeException $error) {
        $failure = $error->getMessage();
    } finally {
        if ($lock) {
            delete_option(IMPORT_LOCK);
        }
    }

    if (isset($failure)) {
        wp_send_json_error(['message' => $failure], 400);
    }
    wp_send_json_success($result);
}

function asset_manifest(): array {
    $file = dirname(__DIR__) . '/asset-checksums.json';
    $manifest = is_readable($file) ? json_decode(file_get_contents($file), true) : null;
    if (!is_array($manifest) || !$manifest) {
        throw new \RuntimeException('Install the generated plugin ZIP to use the browser importer.');
    }
    return $manifest;
}

function count_imported_assets(array $manifest): int {
    $ids = get_posts([
        'post_type' => 'attachment',
        'post_status' => 'inherit',
        'posts_per_page' => -1,
        'fields' => 'ids',
        'meta_key' => ASSET_PATH_META,
    ]);
    update_meta_cache('post', $ids);
    $paths = array_column($manifest, 'asset');
    return count(array_intersect($paths, array_map(static fn (int $id): string => (string) get_post_meta($id, ASSET_PATH_META, true), $ids)));
}

function import_next_admin_page(array $definitions, array $manifest, bool $isolate): array {
    if (count_imported_assets($manifest) !== count($manifest)) {
        throw new \RuntimeException('Upload all approved image archives before creating draft pages.');
    }
    foreach ($definitions as $source => $definition) {
        $id = import_existing_page($source);
        if ($id && get_post_meta($id, SEED_COMPLETE_META, true)) {
            continue;
        }
        write_import([$source => $definition], null, false, $isolate);
        return ['message' => 'Imported draft: ' . $definition['title'], 'done' => false];
    }
    return ['message' => 'All prototype drafts are ready in Pages.', 'done' => true];
}

function import_asset_archive(array $file, array $manifest): array {
    if (!class_exists('ZipArchive')) {
        throw new \RuntimeException('PHP ZipArchive is required for the browser importer.');
    }
    $tmp = (string) ($file['tmp_name'] ?? '');
    $limit = min(wp_max_upload_size(), MAX_ASSET_ARCHIVE_BYTES);
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($tmp) || filesize($tmp) > $limit) {
        throw new \RuntimeException('The ZIP upload failed or exceeded the WordPress upload limit.');
    }
    $archive = new \ZipArchive();
    if ($archive->open($tmp, \ZipArchive::RDONLY) !== true) {
        throw new \RuntimeException('Could not open the approved image archive.');
    }

    load_media_tools();
    $prepared = [];
    $seen = [];
    $bytes = 0;
    try {
        if ($archive->numFiles === 0 || $archive->numFiles > MAX_ASSET_ENTRIES) {
            throw new \RuntimeException('Unexpected number of images in the archive.');
        }
        for ($i = 0; $i < $archive->numFiles; $i++) {
            $entry = $archive->statIndex($i);
            $name = $entry['name'] ?? '';
            $expected = $manifest[$name] ?? null;
            $bytes += $entry['size'] ?? 0;
            if (!$expected || isset($seen[$name]) || $entry['size'] !== $expected['bytes'] || $bytes > 20 * 1024 * 1024) {
                throw new \RuntimeException('The archive contains an unexpected, duplicate, or oversized image.');
            }
            $seen[$name] = true;
            if (imported_attachment_id($expected['asset'])) {
                continue;
            }
            $prepared[$name] = prepare_archive_image($archive, $name, $expected);
        }

        foreach ($prepared as $name => $file_path) {
            $item = $manifest[$name];
            finish_attachment($file_path, basename($name), $item['asset'], $item['alt']);
        }
    } finally {
        foreach ($prepared as $file_path) {
            if (is_file($file_path)) {
                wp_delete_file($file_path);
            }
        }
        $archive->close();
    }

    return ['message' => sprintf('Imported %d images. %d already existed.', count($prepared), count($seen) - count($prepared))];
}

function prepare_archive_image(\ZipArchive $archive, string $name, array $expected): string {
    $temp = wp_tempnam(basename($name));
    $input = $archive->getStream($name);
    $output = $temp ? fopen($temp, 'wb') : false;
    $bytes = $input && $output ? stream_copy_to_stream($input, $output, $expected['bytes'] + 1) : false;
    if ($input) {
        fclose($input);
    }
    if ($output) {
        fclose($output);
    }

    if (!$temp || $bytes !== $expected['bytes'] || !hash_equals($expected['sha256'], (string) hash_file('sha256', $temp)) || wp_get_image_mime($temp) !== $expected['mime']) {
        if ($temp) {
            wp_delete_file($temp);
        }
        throw new \RuntimeException('An archived image does not match the versioned seed: ' . basename($name));
    }
    return $temp;
}
