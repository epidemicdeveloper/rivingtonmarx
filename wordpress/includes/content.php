<?php

namespace Rivington\Headless;

const SOURCE_META = '_rivington_source';
const PREVIOUS_PATH_META = '_rivington_previous_path';
const LAST_PUBLIC_PATH_META = '_rivington_last_public_path';
const SEED_COMPLETE_META = '_rivington_seed_complete';
const ISOLATED_SLUG_META = '_rivington_isolated_slug';
const ASSET_PATH_META = '_rivington_asset_path';
const LINK_PROTOCOLS = ['http', 'https', 'mailto', 'tel'];
const PROJECT_ALIAS_PATH = '/project';
const WORK_SEO_SOURCE = 'work-seo';

/** @return array<string, array> Page definitions keyed by source key. */
function content_definitions(): array {
    static $definitions;
    if (isset($definitions)) {
        return $definitions;
    }

    $file = dirname(__DIR__) . '/content-seed.json';
    if (!is_readable($file)) {
        return $definitions = [];
    }

    $seed = json_decode(file_get_contents($file), true);
    $definitions = [];
    foreach ($seed['pages'] ?? [] as $page) {
        $definitions[$page['sourceKey']] = $page;
    }

    return $definitions;
}

function source_key(int $id): string {
    return (string) get_post_meta($id, SOURCE_META, true);
}

function field_name(string $key): string {
    return 'rivington_' . $key;
}

function field_key(string $source, string $key): string {
    return 'field_rivington_' . hash('sha256', $source . '/' . $key);
}

function page_path(\WP_Post $post, bool $preview = false): ?string {
    if ($post->post_type === PORTFOLIO_TYPE) {
        return portfolio_project_path($post, $preview);
    }
    if ($post->post_type !== 'page') {
        return null;
    }

    $source = source_key($post->ID);
    if ($source === 'standard') {
        return standard_page_path($post, $preview);
    }
    if ($post->post_parent !== 0) {
        return null;
    }
    $template_path = content_definitions()[$source]['path'] ?? null;
    if ($template_path === null) {
        return null;
    }
    if ($template_path === '/') {
        return '/';
    }

    $slug = $post->post_name ?: sanitize_title($post->post_title);
    if ($slug !== '' && $slug === get_post_meta($post->ID, ISOLATED_SLUG_META, true)) {
        $slug = basename($template_path);
    }
    if ($slug === '' || !valid_path('/' . $slug)) {
        return null;
    }

    $parent = substr($template_path, 0, strrpos($template_path, '/'));
    return $parent . '/' . $slug;
}

function standard_page_path(\WP_Post $post, bool $preview): ?string {
    $segments = [];
    $seen = [];
    while (true) {
        if ($post->post_type !== 'page' || source_key($post->ID) !== 'standard' || isset($seen[$post->ID])) {
            return null;
        }
        $seen[$post->ID] = true;
        $slug = $post->post_name ?: sanitize_title($post->post_title);
        if (!valid_path('/' . $slug) || $slug === '') {
            return null;
        }
        $segments[] = $slug;
        if (!$post->post_parent) {
            break;
        }
        $parent = get_post($post->post_parent);
        if (!$parent instanceof \WP_Post) {
            return null;
        }
        $public_parent = $parent->post_status === 'publish' && $parent->post_password === '';
        $preview_parent = $preview
            && in_array($parent->post_status, ['draft', 'pending', 'private', 'publish', 'future'], true)
            && current_user_can('edit_post', $parent->ID);
        if (!$public_parent && !$preview_parent) {
            return null;
        }
        $post = $parent;
    }

    $path = '/' . implode('/', array_reverse($segments));
    if (is_project_alias_path($path) || str_starts_with($path, PORTFOLIO_PATH . '/')) {
        return null;
    }
    foreach (content_definitions() as $definition) {
        if ($definition['path'] === $path) {
            return null;
        }
    }
    return valid_path($path) ? $path : null;
}

function is_work_page(\WP_Post $post): bool {
    return $post->post_type === 'page' && $post->post_parent === 0
        && '/' . ($post->post_name ?: sanitize_title($post->post_title)) === PORTFOLIO_PATH;
}

function work_seo_slots(): array {
    return [
        ['key' => 'seo_title', 'label' => 'Search and sharing title', 'type' => 'text'],
        ['key' => 'seo_description', 'label' => 'Search and sharing description', 'type' => 'textarea'],
        ['key' => 'seo_image', 'label' => 'Social sharing image', 'type' => 'image'],
    ];
}

function is_project_alias_path(string $path): bool {
    return $path === PROJECT_ALIAS_PATH
        || (str_starts_with($path, PROJECT_ALIAS_PATH . '/') && substr_count($path, '/') === 2);
}

function valid_path(string $path): bool {
    // WordPress can produce UTF-8 slugs as lower-case percent-encoded bytes.
    return $path === '/' || (strlen($path) <= 1024 && preg_match('~^/(?:(?:[a-z0-9_-]|%[a-f0-9]{2})+/)*(?:[a-z0-9_-]|%[a-f0-9]{2})+$~D', $path) === 1);
}

function inline_markup(string $value): string {
    return wp_kses($value, [
        'a' => ['href' => true],
        'b' => [],
        'br' => [],
        'em' => [],
        'i' => [],
        'span' => ['class' => true],
        'strong' => [],
    ], LINK_PROTOCOLS);
}

function rich_markup(string $value): string {
    // The route renders its own h1. Demote pasted h1s and keep editorial h2–h6.
    $value = preg_replace('~<(/?)h1(?=[\s>])~i', '<$1h2', $value) ?? '';
    $allowed = array_intersect_key(wp_kses_allowed_html('post'), array_flip([
        'a', 'abbr', 'b', 'blockquote', 'br', 'cite', 'code', 'del', 'div', 'em', 'figure', 'figcaption',
        'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'li', 'ol', 'p', 'pre',
        'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'u', 'ul',
    ]));
    foreach ($allowed as &$attributes) {
        unset($attributes['style']);
    }
    unset($attributes);
    return wp_kses($value, $allowed, LINK_PROTOCOLS);
}

function safe_href(string $value): string {
    $value = trim($value);
    if ($value === '' || preg_match('~[\\\\\x00-\x20\x7f]~', $value) || str_starts_with($value, '//')) {
        return '';
    }

    $scheme = wp_parse_url($value, PHP_URL_SCHEME);
    if ($scheme === false || ($scheme !== null && !in_array(strtolower($scheme), LINK_PROTOCOLS, true))) {
        return '';
    }

    return $value;
}

function frontend_url(): string {
    return valid_frontend_origin(configured_value('frontend'));
}

function valid_frontend_origin(string $url): string {
    $url = rtrim($url, '/');
    $parts = wp_parse_url($url);
    if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host'])
        || isset($parts['user']) || isset($parts['pass']) || isset($parts['query'])
        || isset($parts['fragment']) || !empty($parts['path'])) {
        return '';
    }

    return $url;
}
