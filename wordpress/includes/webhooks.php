<?php

namespace Rivington\Headless;

const RETRY_HOOK = 'rivington_headless_webhook_retry';

add_action('wp_after_insert_post', __NAMESPACE__ . '\\queue_post_change', PHP_INT_MAX, 4);
add_action('before_delete_post', __NAMESPACE__ . '\\queue_post_removal', 10, 2);
add_action('delete_attachment', __NAMESPACE__ . '\\queue_global_change');
add_action('wp_update_nav_menu', __NAMESPACE__ . '\\queue_global_change');
add_action('wp_delete_nav_menu', __NAMESPACE__ . '\\queue_global_change');
add_action('created_term', __NAMESPACE__ . '\\queue_global_change');
add_action('edited_term', __NAMESPACE__ . '\\queue_global_change');
add_action('delete_term', __NAMESPACE__ . '\\queue_global_change');
add_action('added_option', __NAMESPACE__ . '\\queue_option_change');
add_action('deleted_option', __NAMESPACE__ . '\\queue_option_change');
add_action('updated_option', __NAMESPACE__ . '\\queue_option_change');
add_action('shutdown', __NAMESPACE__ . '\\flush_webhook', PHP_INT_MAX);
add_action(RETRY_HOOK, __NAMESPACE__ . '\\deliver_webhook', 10, 2);
add_filter('aioseo_save_post', __NAMESPACE__ . '\\queue_seo_change', 10, 2);

foreach (['added_post_meta', 'updated_post_meta', 'deleted_post_meta'] as $event) {
    add_action($event, __NAMESPACE__ . '\\queue_meta_change', 10, 3);
}

/** @return array{active:bool, global:bool, paths:array<string,bool>} */
function &pending_change(): array {
    static $pending = ['active' => false, 'global' => false, 'paths' => []];
    return $pending;
}

function queue_global_change(): void {
    $pending = &pending_change();
    $pending['active'] = true;
    $pending['global'] = true;
}

function queue_path_change(?string ...$paths): void {
    $pending = &pending_change();
    foreach ($paths as $path) {
        if ($path !== null) {
            $pending['active'] = true;
            $pending['paths'][$path] = true;
        }
    }
}

function queue_post_change(int $id, \WP_Post $post, bool $update, ?\WP_Post $before): void {
    if ($post->post_type === 'attachment' || $post->post_type === 'nav_menu_item') {
        queue_global_change();
        return;
    }
    $was_public = $before && $before->post_status === 'publish' && $before->post_password === '';
    $is_public = $post->post_status === 'publish' && $post->post_password === '';
    if (!$was_public && !$is_public) {
        return;
    }

    if ($post->post_type === PORTFOLIO_TYPE) {
        queue_path_change('/', PORTFOLIO_PATH);
    }

    $last_public_path = (string) get_post_meta($id, LAST_PUBLIC_PATH_META, true);
    $old_path = $was_public ? page_path($before) : ($last_public_path !== '' ? $last_public_path : null);
    $new_path = $is_public ? page_path($post) : null;
    if ($old_path !== null && $new_path !== null && $old_path !== $new_path
        && !in_array($old_path, get_post_meta($id, PREVIOUS_PATH_META, false), true)) {
        add_post_meta($id, PREVIOUS_PATH_META, $old_path);
    }
    if ($new_path !== null && $new_path !== $last_public_path) {
        update_post_meta($id, LAST_PUBLIC_PATH_META, $new_path);
    }
    queue_path_change($old_path, $new_path);
    if (about_slide_index($id) !== null) {
        queue_path_change('/');
    }
}

function queue_post_removal(int $id, \WP_Post $post): void {
    if ($post->post_status === 'publish') {
        queue_path_change(page_path($post));
        if ($post->post_type === PORTFOLIO_TYPE) {
            queue_path_change('/', PORTFOLIO_PATH);
        }
        if (about_slide_index($id) !== null) {
            queue_path_change('/');
        }
    }
}

function queue_meta_change($meta_id, int $id, string $key): void {
    if (in_array($key, ['_wp_attachment_image_alt', '_wp_attached_file', '_wp_attachment_metadata'], true)) {
        queue_global_change();
        return;
    }
    if ($key === SOURCE_META || $key === ABOUT_SLIDE_META) {
        // Opt-out removes the path metadata before the deleted hook can read it.
        queue_global_change();
        return;
    }
    if (!str_starts_with($key, 'rivington_')) {
        return;
    }
    $post = get_post($id);
    if ($post instanceof \WP_Post && $post->post_status === 'publish') {
        queue_path_change(page_path($post));
        if ($post->post_type === PORTFOLIO_TYPE) {
            queue_path_change('/', PORTFOLIO_PATH);
        }
        if (about_slide_index($id) !== null) {
            queue_path_change('/');
        }
    }
}

function queue_option_change(string $option): void {
    if ($option === PORTFOLIO_PUBLIC || $option === PORTFOLIO_MIGRATED) {
        queue_path_change('/', PORTFOLIO_PATH);
        return;
    }
    if ($option === PRIMARY_NAVIGATION_OPTION || $option === 'aioseo_options' || str_starts_with($option, 'theme_mods_')) {
        queue_global_change();
    }
}

function queue_seo_change($data, $aioseo_post = null) {
    // AIOSEO calls this filter immediately before writing its SEO record.
    // Deferring the webhook to shutdown lets it read the completed save.
    $post_id = absint($aioseo_post->post_id ?? (is_array($data) ? ($data['post_id'] ?? 0) : ($data->post_id ?? 0)));
    if ($post_id === 0) {
        queue_global_change();
        return $data;
    }

    $post = get_post($post_id);
    if ($post instanceof \WP_Post && $post->post_status === 'publish') {
        queue_path_change(page_path($post));
        if ($post->post_type === PORTFOLIO_TYPE) {
            queue_path_change('/', PORTFOLIO_PATH);
        }
        if (about_slide_index($post_id) !== null) {
            queue_path_change('/');
        }
    }
    return $data;
}

function flush_webhook(): void {
    $pending = &pending_change();
    if (!$pending['active'] || frontend_url() === '' || webhook_secret() === '') {
        return;
    }

    $event = ['id' => wp_generate_uuid4(), 'type' => 'content.changed'];
    $paths = array_keys($pending['paths']);
    if (!$pending['global'] && count($paths) <= 20 && strlen((string) wp_json_encode($paths)) <= 7000) {
        $event['paths'] = $paths;
    }
    $pending['active'] = false;
    deliver_webhook($event, 0);
}

function webhook_secret(): string {
    $secret = configured_value('webhook');
    return strlen($secret) >= 32 ? $secret : '';
}

function deliver_webhook(array $event, int $attempt): void {
    $url = frontend_url();
    $secret = webhook_secret();
    if ($url === '' || $secret === '') {
        return;
    }

    $body = wp_json_encode($event);
    $ts = (string) time();
    $response = wp_safe_remote_post($url . '/api/revalidate', [
        'method' => 'POST',
        'timeout' => 4,
        'redirection' => 0,
        'limit_response_size' => 1024,
        'headers' => [
            'Content-Type' => 'application/json',
            'X-Rivington-Timestamp' => $ts,
            'X-Rivington-Signature' => hash_hmac('sha256', $ts . '.' . $body, $secret),
        ],
        'body' => $body,
    ]);
    $status = is_wp_error($response) ? 0 : wp_remote_retrieve_response_code($response);
    if ($status >= 200 && $status < 300) {
        return;
    }

    $delays = [20, 90, 300];
    if (isset($delays[$attempt]) && ($status === 0 || $status === 429 || $status >= 500)) {
        $scheduled = wp_schedule_single_event(time() + $delays[$attempt], RETRY_HOOK, [$event, $attempt + 1]);
        if ($scheduled) {
            return;
        }
    }

    error_log(sprintf('Rivington frontend revalidation failed (event %s, status %d, attempt %d).', $event['id'], $status, $attempt + 1));
}
