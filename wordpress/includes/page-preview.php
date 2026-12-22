<?php

namespace Rivington\Headless;

const PAGE_PREVIEW_FIELDS = '_rivington_preview_fields';

add_filter('preview_post_link', __NAMESPACE__ . '\native_page_preview_link', 10, 2);
add_filter('page_row_actions', __NAMESPACE__ . '\published_page_view_action', 10, 2);
add_action('template_redirect', __NAMESPACE__ . '\native_page_preview_redirect', 1);
add_action('enqueue_block_editor_assets', __NAMESPACE__ . '\enqueue_page_preview_assets');
add_filter('rest_request_before_callbacks', __NAMESPACE__ . '\prepare_page_preview_fields', 10, 3);
add_filter('rest_request_after_callbacks', __NAMESPACE__ . '\finish_page_preview_fields', 10, 3);

function page_preview_nonce_action(int $id, int $revision_id): string {
    return 'rivington_preview_' . $id . ($revision_id ? '_' . $revision_id : '');
}

function page_preview_action_url(int $id, int $revision_id = 0): string {
    $args = ['action' => 'rivington_preview', 'post' => $id];
    if ($revision_id) {
        $args['revision'] = $revision_id;
    }
    return add_query_arg(
        $args + ['_wpnonce' => wp_create_nonce(page_preview_nonce_action($id, $revision_id))],
        admin_url('admin-post.php')
    );
}

function page_preview_autosave(int $id, int $revision_id, ?int $editor_id = null): ?\WP_Post {
    if ($revision_id < 1) {
        return null;
    }
    $revision = get_post($revision_id);
    return $revision instanceof \WP_Post && wp_is_post_autosave($revision) === $id
        && ($editor_id === null || (int) $revision->post_author === $editor_id)
        ? $revision
        : null;
}

function can_open_frontend_preview(\WP_Post $post): bool {
    return current_user_can('edit_post', $post->ID)
        && page_path($post, true) !== null && frontend_url() !== '' && strlen(configured_value('preview')) >= 32;
}

function published_page_view_action(array $actions, \WP_Post $post): array {
    if ($post->post_status !== 'publish' || $post->post_password !== '' || !isset($actions['view'])) {
        return $actions;
    }
    $frontend = frontend_url();
    $path = page_path($post);
    if ($frontend !== '' && $path !== null) {
        $actions['view'] = sprintf(
            '<a href="%s" aria-label="%s">%s</a>',
            esc_url($frontend . $path),
            esc_attr(sprintf('View %s on the live site', get_the_title($post))),
            esc_html__('View')
        );
    }
    return $actions;
}

function native_page_preview_link(string $link, \WP_Post $post): string {
    if (!can_open_frontend_preview($post)) {
        return $link;
    }
    parse_str((string) wp_parse_url($link, PHP_URL_QUERY), $query);
    // Core includes preview_id only on an autosave preview. An ordinary saved
    // preview or the metabox link must not pick a previous editing session's revision.
    $revision = (int) ($query['preview_id'] ?? 0) === $post->ID
        ? wp_get_post_autosave($post->ID, get_current_user_id())
        : false;
    return page_preview_action_url($post->ID, $revision ? $revision->ID : 0);
}

function native_page_preview_redirect(): void {
    // Gutenberg builds a permalink with preview=true when core has no autosave
    // URL, including after saving an author's draft.
    if (($_GET['preview'] ?? '') !== 'true') {
        return;
    }
    $post = get_queried_object();
    if (!$post instanceof \WP_Post || $post->post_type !== 'page' || !current_user_can('edit_post', $post->ID)) {
        return;
    }
    $path = page_path($post, true);
    $frontend = frontend_url();
    $secret = configured_value('preview');
    if ($path !== null && $frontend !== '' && strlen($secret) >= 32) {
        redirect_page_preview($post->ID, $path, $frontend, $secret);
    }
}

function redirect_page_preview(int $id, string $path, string $frontend, string $secret, int $revision_id = 0): void {
    $ts = time();
    $parameters = ['path' => $path, 'id' => $id, 'ts' => $ts];
    $scope = "$ts.$id.$path";
    if ($revision_id) {
        $parameters['revision'] = $revision_id;
        $scope .= ".$revision_id";
    }
    $parameters['sig'] = hash_hmac('sha256', $scope, $secret);

    nocache_headers();
    header('Cache-Control: private, no-store');
    header('Referrer-Policy: no-referrer');
    $query = http_build_query($parameters, '', '&', PHP_QUERY_RFC3986);
    // The destination origin comes only from a validated server setting.
    wp_redirect($frontend . '/api/preview?' . $query, 302, 'Rivington Marx');
    exit;
}

/** Field keys and their ACF post-meta names for an approved Page layout. */
function page_preview_field_names(int $id): array {
    $source = source_key($id);
    $layout = get_post_type($id) === PORTFOLIO_TYPE ? portfolio_layout($id) : null;
    $post = $source === 'standard' ? get_post($id) : null;
    if ($post instanceof \WP_Post && is_work_page($post)) {
        $layout = ['source' => WORK_SEO_SOURCE, 'fields' => work_seo_slots()];
    }
    $slide = $layout === null && about_content_migrated() ? about_slide_index($id) : null;
    $slots = $layout['fields'] ?? ($slide !== null ? about_text_slots($slide) : (content_definitions()[$source]['fields'] ?? []));
    if ($layout !== null) {
        $source = $layout['source'];
    } elseif ($slide !== null) {
        $source = 'index';
    }
    $fields = [];
    foreach ($slots as $slot) {
        $key = $slot['key'];
        $name = field_name($key);
        $fields[field_key($source, $key)] = $name;
        if ($slot['type'] === 'image') {
            $fields[field_key($source, '#alt:' . $key)] = $name . '_alt_override';
        }
    }
    return $fields;
}

function enqueue_page_preview_assets(): void {
    global $post;
    if (!$post instanceof \WP_Post || $post->post_type !== 'page'
        || !page_preview_field_names($post->ID) || frontend_url() === '' || strlen(configured_value('preview')) < 32) {
        return;
    }
    $asset = dirname(__DIR__) . '/assets/page-preview.js';
    wp_enqueue_script(
        'rivington-page-preview',
        plugins_url('assets/page-preview.js', dirname(__DIR__) . '/rivington-headless.php'),
        ['wp-api-fetch'],
        (string) filemtime($asset),
        true
    );
}

function page_autosave_request_id(\WP_REST_Request $request): int {
    if ($request->get_method() !== 'POST'
        || !preg_match('~^/wp/v2/pages/([1-9][0-9]*)/autosaves/?$~D', $request->get_route(), $matches)) {
        return 0;
    }
    return (int) $matches[1];
}

function prepare_page_preview_fields($response, $handler, \WP_REST_Request $request) {
    $id = page_autosave_request_id($request);
    $input = $request->get_param('rivingtonPreviewFields');
    if ($response !== null || !$id || !is_array($input) || !current_user_can('edit_post', $id)) {
        return $response;
    }
    $values = array_filter(array_intersect_key($input, page_preview_field_names($id)), 'is_string');
    if (!$values) {
        return $response;
    }
    $meta = (array) $request->get_param('meta');
    $meta[PAGE_PREVIEW_FIELDS] = $values;
    $request->set_param('meta', $meta);
    // WordPress writes these values with update_metadata on the autosave revision.
    // The key is private and is neither registered on the Page nor exposed by REST.
    add_filter('wp_post_revision_meta_keys', __NAMESPACE__ . '\page_preview_revision_meta_keys', 10, 2);
    return $response;
}

function page_preview_revision_meta_keys(array $keys, string $type): array {
    return $type === 'page' ? array_merge($keys, [PAGE_PREVIEW_FIELDS]) : $keys;
}

function finish_page_preview_fields($response, $handler, \WP_REST_Request $request) {
    if (page_autosave_request_id($request)) {
        remove_filter('wp_post_revision_meta_keys', __NAMESPACE__ . '\page_preview_revision_meta_keys', 10);
    }
    return $response;
}

function revision_page_fields(int $id, \WP_Post $revision): array {
    $fields = page_preview_field_names($id);
    $meta_names = array_fill_keys(array_values($fields), true) + [PAGE_PREVIEW_FIELDS => true];
    // WPGraphQL normally resolves revision metadata from the saved parent.
    $revision_id = (int) $revision->ID;
    $use_parent = static fn (bool $default, int $object_id, ?string $meta_key): bool =>
        $object_id === $revision_id && isset($meta_names[$meta_key]) ? false : $default;
    add_filter('graphql_resolve_revision_meta_from_parent', $use_parent, 10, 3);
    try {
        $values = get_metadata('post', $revision->ID, PAGE_PREVIEW_FIELDS, true);
        $values = is_array($values) ? $values : [];
        foreach ($fields as $key => $name) {
            if (!array_key_exists($key, $values) && metadata_exists('post', $revision->ID, $name)) {
                // ACF stores legacy Classic Editor previews on the revision itself.
                $values[$key] = get_metadata('post', $revision->ID, $name, true);
            }
        }
        return $values;
    } finally {
        remove_filter('graphql_resolve_revision_meta_from_parent', $use_parent, 10);
    }
}
