<?php

namespace Rivington\Headless;

add_action('acf/init', __NAMESPACE__ . '\\register_fields');
add_action('acf/validate_save_post', __NAMESPACE__ . '\\validate_complete_editor_submission');
add_action('acf/save_post', __NAMESPACE__ . '\\protect_draft_fields', 5);
add_action('add_meta_boxes_page', __NAMESPACE__ . '\\register_page_controls');
add_action('add_meta_boxes_' . PORTFOLIO_TYPE, __NAMESPACE__ . '\register_portfolio_controls');
add_filter('post_row_actions', __NAMESPACE__ . '\portfolio_row_actions', 10, 2);
add_filter('wp_insert_post_data', __NAMESPACE__ . '\save_portfolio_slug', 10, 2);
add_action('save_post_page', __NAMESPACE__ . '\\save_page_controls', 10, 2);
add_action('admin_post_rivington_preview', __NAMESPACE__ . '\\send_editor_to_preview');

add_action('admin_bar_menu', __NAMESPACE__ . '\point_admin_site_links_to_frontend', 100);

function point_admin_site_links_to_frontend(\WP_Admin_Bar $toolbar): void {
    if (!is_admin()) {
        return;
    }
    $frontend = frontend_url();
    if ($frontend === '') {
        return;
    }

    foreach (['site-name', 'view-site'] as $id) {
        $node = $toolbar->get_node($id);
        if ($node) {
            $node->href = $frontend . '/';
            $toolbar->add_node((array) $node);
        }
    }
}

function register_fields(): void {
    if (!class_exists('ACF_Location')) {
        return;
    }

    acf_register_location_type(Seeded_Page_Location::class);
    foreach (content_definitions() as $source => $definition) {
        foreach (navigation_legacy_fields($source) + unused_editor_labels($source) as $key => $_) {
            add_filter('acf/prepare_field/key=' . field_key($source, $key), '__return_false');
        }
        $slots = $definition['fields'];
        if ($source === 'index' && portfolio_migrated()) {
            $owned = portfolio_home_field_keys();
            $legacy = array_filter($slots, static fn (array $slot): bool => isset($owned[$slot['key']]));
            if ($legacy) {
                // Keep original keys resolvable during rollback and public cutover.
                register_content_group($source, 'Legacy Work fields', $legacy, 'index-portfolio-legacy');
                $slots = array_filter($slots, static fn (array $slot): bool => !isset($owned[$slot['key']]));
            }
        }
        if ($source === 'index' && about_content_migrated()) {
            $moved = about_home_text_keys();
            $slots = array_filter($slots, static fn (array $slot): bool => !isset($moved[$slot['key']]));
        }
        register_content_group($source, $definition['title'], $slots, $source);
    }
    if (about_content_migrated()) {
        foreach (array_merge(['About'], array_values(about_profiles())) as $slide => $title) {
            register_content_group('index', $title, about_text_slots($slide), 'about-slide-' . $slide);
        }
    }
    foreach (portfolio_definitions() as $slug => $definition) {
        $source = portfolio_source_key($slug);
        foreach (unused_editor_labels($source) as $key => $_) {
            add_filter('acf/prepare_field/key=' . field_key($source, $key), '__return_false');
        }
        register_content_group($source, $definition['title'], $definition['fields'], $source);
    }
    register_content_group(PORTFOLIO_PROJECT_LAYOUT, 'Portfolio Project', portfolio_project_slots(), PORTFOLIO_PROJECT_LAYOUT);
    if (acf_get_field_type('repeater')) {
        register_portfolio_gallery();
    }
    register_content_group(WORK_SEO_SOURCE, 'Work SEO', work_seo_slots(), WORK_SEO_SOURCE);
}

/** Keep the registered fields and their saved data available outside the editor. */
function unused_editor_labels(string $source): array {
    $keys = match ($source) {
        'index' => ['field_213', 'field_222', 'field_231', 'field_240', 'field_249', 'field_258', 'field_262'],
        'portfolio-the-nile-nocturne' => ['field_513', 'field_517'],
        default => [],
    };
    return array_fill_keys($keys, true);
}

function register_portfolio_gallery(): void {
    $key = field_key(PORTFOLIO_GALLERY, PORTFOLIO_GALLERY);
    $image = acf_field(PORTFOLIO_GALLERY, [
        'key' => 'image', 'label' => 'Image', 'type' => 'image', 'required' => true,
    ]);
    $image['instructions'] = '';
    acf_add_local_field_group([
        'key' => 'group_rivington_portfolio_gallery',
        'title' => 'Project gallery',
        'location' => [[['param' => 'post_type', 'operator' => '==', 'value' => PORTFOLIO_TYPE]]],
        'menu_order' => 10,
        'fields' => [[
            'key' => $key,
            'name' => field_name(PORTFOLIO_GALLERY),
            'label' => 'Gallery images',
            'type' => 'repeater',
            'layout' => 'table',
            'button_label' => 'Add image',
            'instructions' => 'Images appear in this order in the project story. Drag rows to reorder them.',
            'sub_fields' => [
                $image,
                [
                    'key' => field_key(PORTFOLIO_GALLERY, 'alt'),
                    'name' => field_name('alt'),
                    'label' => 'Alt text override',
                    'type' => 'text',
                    'instructions' => 'Leave blank to use the image’s Media Library alt text.',
                ],
            ],
        ]],
    ]);
    add_filter('acf/load_value/key=' . $key, __NAMESPACE__ . '\load_portfolio_gallery', 10, 2);

    foreach (array_keys(portfolio_definitions()) as $slug) {
        $source = portfolio_source_key($slug);
        $slots = portfolio_definitions()[$slug]['fields'];
        hide_legacy_portfolio_gallery($source, $slots, portfolio_legacy_gallery_slots([
            'templateSlug' => $slug, 'fields' => $slots,
        ]));
    }
    $slots = portfolio_project_slots();
    hide_legacy_portfolio_gallery(PORTFOLIO_PROJECT_LAYOUT, $slots, portfolio_legacy_gallery_slots([
        'templateSlug' => null, 'fields' => $slots,
    ]));
}

function hide_legacy_portfolio_gallery(string $source, array $slots, array $gallery): void {
    $keys = array_fill_keys(array_column($gallery, 'key'), true);
    $visible_sections = [];
    foreach ($slots as $slot) {
        if (!isset($keys[$slot['key']])) {
            $visible_sections[$slot['section']] = true;
            continue;
        }
        add_filter('acf/prepare_field/key=' . field_key($source, $slot['key']), '__return_false');
        add_filter('acf/prepare_field/key=' . field_key($source, '#alt:' . $slot['key']), '__return_false');
    }
    foreach (array_diff(array_unique(array_column($gallery, 'section')), array_keys($visible_sections)) as $section) {
        add_filter('acf/prepare_field/key=' . field_key($source, '#tab:' . $section), '__return_false');
    }
}

function register_content_group(string $source, string $title, array $slots, string $location): void {
    $fields = [];
    $sections = [];
    foreach ($slots as $slot) {
        $section = $slot['section'] ?? 'Page content';
        $sections[$section][] = $slot;
    }
    foreach ($sections as $section => $section_slots) {
        if (count($sections) > 1) {
            $label = str_starts_with($source, 'portfolio-')
                ? preg_replace(
                    ['/^work · slide \d+$/', '/^Portfolio · story \d+$/', '/^Portfolio · preview \d+$/'],
                    ['Work card', 'Project details', 'Index preview'],
                    $section
                )
                : $section;
            $fields[] = [
                'key' => field_key($location, '#tab:' . $section),
                'label' => $label,
                'type' => 'tab',
                'placement' => $source === 'index' ? 'left' : 'top',
            ];
        }
        foreach ($section_slots as $slot) {
            $fields[] = acf_field($source, $slot);
            if ($slot['type'] === 'image') {
                $fields[] = [
                    'key' => field_key($source, '#alt:' . $slot['key']),
                    'name' => field_name($slot['key']) . '_alt_override',
                    'label' => $slot['label'] . ' alternative text',
                    'type' => 'text',
                    'instructions' => 'Use when this placement needs a different description from the Media Library. Clear to use the Media Library value.',
                ];
            }
        }
    }
    acf_add_local_field_group([
        'key' => 'group_rivington_' . hash('sha256', $location),
        'title' => $title . ' â€” frontend content',
        'fields' => $fields,
        'location' => [[['param' => 'rivington_source', 'operator' => '==', 'value' => $location]]],
        'position' => 'normal',
        'hide_on_screen' => ['the_content'],
    ]);
}

function acf_field(string $source, array $slot): array {
    $key = field_key($source, $slot['key']);
    $settings = [
        'key' => $key,
        'name' => field_name($slot['key']),
        'label' => $slot['label'],
        'required' => empty($slot['required']) ? 0 : 1,
    ];
    if (!empty($slot['useSeedDefault'])) {
        $settings['default_value'] = $slot['value'];
    }

    switch ($slot['type']) {
        case 'wysiwyg':
            return $settings + [
                'type' => 'wysiwyg',
                'media_upload' => 0,
                'delay' => 1,
                'tabs' => 'visual',
                'instructions' => 'Use paragraphs, lists, emphasis, links and heading levels 2 to 6. The page layout provides its main heading.',
            ];
        case 'inline':
            return $settings + [
                'type' => 'textarea',
                'rows' => 2,
                'instructions' => 'Use <em> for emphasis, <strong> for bold, and <br> for an intentional line break. Keep the heading short.',
            ];
        case 'textarea':
            return $settings + ['type' => 'textarea', 'rows' => 3];
        case 'google_map_embed':
            add_filter('acf/validate_value/key=' . $key, __NAMESPACE__ . '\\validate_google_map_embed', 10, 2);
            return $settings + [
                'type' => 'textarea',
                'rows' => 4,
                'instructions' => 'Paste the iframe from Google Maps → Share → Embed a map. Clear the field to hide the map.',
            ];
        case 'true_false':
            return $settings + ['type' => 'true_false'];
        case 'typeform_embed':
            add_filter('acf/validate_value/key=' . $key, __NAMESPACE__ . '\validate_typeform_embed', 10, 2);
            return $settings + [
                'type' => 'textarea',
                'rows' => 4,
                'default_value' => $slot['value'] ?? '',
                'instructions' => 'Paste the Typeform embed snippet containing the data-tf-live attribute. Leave blank to use the default form.',
            ];
        case 'image':
            return $settings + [
                'type' => 'image',
                'return_format' => 'id',
                'preview_size' => 'medium',
                'mime_types' => 'jpg,jpeg,png,webp,avif',
                'instructions' => 'Choose an image with framing similar to the prototype. Set its alternative text in the Media Library.',
            ];
        case 'url':
            add_filter('acf/validate_value/key=' . $key, __NAMESPACE__ . '\\validate_link_field', 10, 2);
            return $settings + [
                'type' => 'text',
                'instructions' => 'Use an HTTPS address, site path, section anchor, mailto: address, or tel: number.',
            ];
        default:
            return $settings + ['type' => 'text'];
    }
}

function validate_google_map_embed(bool|string $valid, mixed $value): bool|string {
    if ($valid !== true || (is_string($value) && trim($value) === '')) {
        return $valid;
    }
    return is_string($value) && google_map_embed_url(wp_unslash($value)) !== ''
        ? true
        : 'Paste the iframe code from Google Maps → Share → Embed a map.';
}

function validate_typeform_embed(bool|string $valid, mixed $value): bool|string {
    if ($valid !== true || (is_string($value) && trim($value) === '')) {
        return $valid;
    }
    // ACF validates the slashed WordPress request value before persisting it.
    return is_string($value) && typeform_live_id(wp_unslash($value)) !== ''
        ? true
        : 'Paste a Typeform embed snippet with a valid data-tf-live ID.';
}

function validate_link_field(bool|string $valid, mixed $value): bool|string {
    if ($valid === true && is_string($value) && $value !== '' && safe_href($value) === '') {
        return 'Enter a valid website, section, email or telephone link.';
    }

    return $valid;
}

function editor_submission_is_complete(int $id): bool {
    $fields = $_POST['acf'] ?? null;
    $layout = get_post_type($id) === PORTFOLIO_TYPE ? portfolio_layout($id) : null;
    $source = $layout['source'] ?? source_key($id);
    $definition = $layout ?? (content_definitions()[$source] ?? null);
    $slide = about_content_migrated() ? about_slide_index($id) : null;
    if ($slide !== null) {
        $source = 'index';
        $definition = ['fields' => about_text_slots($slide)];
    }
    if (!is_array($fields) || $definition === null || ($_POST['_acf_screen'] ?? '') !== 'post') {
        return true;
    }

    $legacy_fields = navigation_legacy_fields($source) + unused_editor_labels($source);
    $gallery_key = field_key(PORTFOLIO_GALLERY, PORTFOLIO_GALLERY);
    if ($layout !== null && acf_get_field($gallery_key)) {
        if (!array_key_exists($gallery_key, $fields)) {
            return false;
        }
        $legacy_fields += array_fill_keys(array_column(portfolio_legacy_gallery_slots($layout), 'key'), true);
    }
    if ($source === 'index' && portfolio_migrated()) {
        $legacy_fields += portfolio_home_field_keys();
    }
    if ($slide === null && $source === 'index' && about_content_migrated()) {
        $legacy_fields += about_home_text_keys();
    }
    foreach ($definition['fields'] as $slot) {
        if (isset($legacy_fields[$slot['key']])) {
            continue;
        }
        if (!array_key_exists(field_key($source, $slot['key']), $fields)
            || ($slot['type'] === 'image' && !array_key_exists(field_key($source, '#alt:' . $slot['key']), $fields))) {
            return false;
        }
    }
    return true;
}

function validate_complete_editor_submission(): void {
    if (!editor_submission_is_complete(absint($_POST['_acf_post_id'] ?? 0))) {
        acf_add_validation_error('', 'WordPress received an incomplete page form. Ask the site administrator to check PHP max_input_vars before saving again.');
    }
}

function protect_draft_fields($id): void {
    // ACF skips its normal validation when saving drafts.
    if (is_numeric($id) && !editor_submission_is_complete((int) $id)) {
        unset($_POST['acf']);
        wp_die('WordPress received an incomplete page form. Check PHP max_input_vars before saving again.', '', ['response' => 400, 'back_link' => true]);
    }
}

// Load the class only after ACF has loaded its base location type.
add_action('acf/init', static function (): void {
    if (class_exists('ACF_Location')) {
        require_once __DIR__ . '/seeded-page-location.php';
    }
}, 5);

function register_page_controls(\WP_Post $post): void {
    add_meta_box('rivington-headless', 'Rivington Marx frontend', __NAMESPACE__ . '\\render_page_controls', 'page', 'side');
}

function register_portfolio_controls(\WP_Post $post): void {
    remove_meta_box('slugdiv', PORTFOLIO_TYPE, 'normal');
    add_meta_box('rivington-portfolio-url', 'Frontend URL', __NAMESPACE__ . '\render_portfolio_controls', PORTFOLIO_TYPE, 'side');
}

function render_portfolio_controls(\WP_Post $post): void {
    if ($post->post_status !== 'pending' || current_user_can('publish_post', $post->ID)) {
        wp_nonce_field('rivington_portfolio_slug_' . $post->ID, 'rivington_portfolio_slug_nonce');
        echo '<p><label for="rivington-portfolio-slug">URL slug</label></p>';
        echo '<input class="widefat" type="text" id="rivington-portfolio-slug" name="rivington_portfolio_slug" value="' . esc_attr($post->post_name) . '">';
        echo '<p>WordPress generates a slug from the title when this field is blank.</p>';
    }
    $path = portfolio_project_path($post, true);
    if ($path !== null && frontend_url() !== '') {
        echo '<p><code>' . esc_html($path) . '</code></p>';
    }
    if ($post->post_status === 'auto-draft') {
        echo '<p>Save a draft to preview the project on the frontend.</p>';
    } elseif (can_open_frontend_preview($post)) {
        echo '<p><a class="button" href="' . esc_url(page_preview_action_url($post->ID)) . '">Preview on the frontend</a></p>';
        echo '<p>This button opens the last saved version.</p>';
    }
}

function save_portfolio_slug(array $data, array $postarr): array {
    $id = (int) ($postarr['ID'] ?? 0);
    $input = $_POST['rivington_portfolio_slug'] ?? null;
    $nonce = $_POST['rivington_portfolio_slug_nonce'] ?? null;
    if (($data['post_type'] ?? '') !== PORTFOLIO_TYPE || $id < 1 || !is_string($input) || !is_string($nonce)
        || !wp_verify_nonce(wp_unslash($nonce), 'rivington_portfolio_slug_' . $id)
        || !current_user_can('edit_post', $id)
        || ($data['post_status'] === 'pending' && !current_user_can('publish_post', $id))) {
        return $data;
    }
    $slug = sanitize_title(wp_unslash($input));
    if ($slug === '') {
        $slug = sanitize_title(wp_unslash($data['post_title']));
    }
    $data['post_name'] = wp_unique_post_slug($slug, $id, $data['post_status'], PORTFOLIO_TYPE, 0);
    return $data;
}

function portfolio_row_actions(array $actions, \WP_Post $post): array {
    if ($post->post_type !== PORTFOLIO_TYPE) {
        return $actions;
    }
    if (can_open_frontend_preview($post) && in_array($post->post_status, ['draft', 'pending', 'private', 'publish', 'future'], true)) {
        $actions['rivington_preview'] = '<a href="' . esc_url(page_preview_action_url($post->ID)) . '">Preview on frontend</a>';
    }
    $path = portfolio_project_path($post);
    if ($path !== null && $post->post_status === 'publish' && $post->post_password === ''
        && frontend_url() !== '' && portfolio_project_visible($post)) {
        $actions['view'] = '<a href="' . esc_url(frontend_url() . $path) . '">View on frontend</a>';
    }
    return $actions;
}

function render_page_controls(\WP_Post $post): void {
    $source = source_key($post->ID);
    if (about_content_migrated() && about_slide_index($post->ID) !== null) {
        echo '<p>Edit the shared About slide text in the frontend content panel. Edit the page slug in the WordPress page settings.</p>';
    } elseif ($source === '' || $source === 'standard') {
        wp_nonce_field('rivington_page_' . $post->ID, 'rivington_page_nonce');
        echo '<p><label><input type="checkbox" name="rivington_standard_page" value="1" ' . checked($source, 'standard', false) . '> Include this page on the frontend</label></p>';
        if (is_work_page($post)) {
            echo '<p>For an included Work page, edit metadata in the Work SEO panel. Leave the body empty and manage project cards in Portfolio.</p>';
        } else {
            echo '<p>Build standard pages with the WordPress editor. For a child page, choose its parent and include both pages on the frontend. Use heading levels 2 to 6 in the body.</p>';
        }
    } else {
        echo '<p>This page uses its assigned Study 10 layout. Edit the fields in the frontend content panel.</p>';
        if ($source === 'index' && (int) ini_get('max_input_vars') < 2000) {
            echo '<p>For this page, configure PHP max_input_vars to at least 2000 to leave room for WordPress and plugin fields.</p>';
        }
    }

    $path = page_path($post, true);
    if (frontend_url() === '' || $path === null || strlen(configured_value('preview')) < 32) {
        return;
    }
    $link = page_preview_action_url($post->ID);
    echo '<p><a href="' . esc_url($link) . '" class="button">Preview on the frontend</a></p>';
    echo '<p>This button opens the last saved version. Use the WordPress Preview control to review unsaved edits.</p>';
}

function save_page_controls(int $id, \WP_Post $post): void {
    $nonce = $_POST['rivington_page_nonce'] ?? '';
    if (!is_string($nonce) || !wp_verify_nonce(sanitize_text_field(wp_unslash($nonce)), 'rivington_page_' . $id) || !current_user_can('edit_post', $id)) {
        return;
    }

    $source = source_key($id);
    if ($source !== '' && $source !== 'standard') {
        return;
    }
    if (isset($_POST['rivington_standard_page'])) {
        update_post_meta($id, SOURCE_META, 'standard');
    } elseif ($source === 'standard') {
        delete_post_meta($id, SOURCE_META);
    }
}

function send_editor_to_preview(): void {
    $id = absint($_GET['post'] ?? 0);
    $revision_id = absint($_GET['revision'] ?? 0);
    check_admin_referer(page_preview_nonce_action($id, $revision_id));
    if (!current_user_can('edit_post', $id)) {
        wp_die('You do not have permission to preview this page.', '', ['response' => 403]);
    }

    $post = get_post($id);
    $path = $post instanceof \WP_Post ? page_path($post, true) : null;
    $frontend = frontend_url();
    $secret = configured_value('preview');
    if ($path === null || strlen($secret) < 32 || $frontend === '') {
        wp_die('Frontend preview is unavailable for this page.', '', ['response' => 404]);
    }
    if ($revision_id && !page_preview_autosave($id, $revision_id, get_current_user_id())) {
        wp_die('This autosave is no longer available. Open a new preview.', '', ['response' => 404]);
    }

    redirect_page_preview($id, $path, $frontend, $secret, $revision_id);
}
