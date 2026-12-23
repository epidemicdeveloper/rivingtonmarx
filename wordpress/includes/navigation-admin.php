<?php

namespace Rivington\Headless;

const NAVIGATION_ADMIN_PAGE = 'rivington-website-navigation';

add_action('after_setup_theme', static function (): void {
    if (primary_navigation_id()) {
        // Enable core's Appearance → Menus entry even with a block theme.
        add_theme_support('menus');
    }
}, 20);

add_action('admin_menu', static function (): void {
    if (primary_navigation_id()) {
        return;
    }
    add_management_page(
        'Website Navigation',
        'Website Navigation',
        'edit_theme_options',
        NAVIGATION_ADMIN_PAGE,
        __NAMESPACE__ . '\\render_navigation_setup'
    );
});
add_action('admin_post_rivington_create_navigation', __NAMESPACE__ . '\\handle_navigation_setup');

function render_navigation_setup(): void {
    if (!current_user_can('edit_theme_options')) {
        wp_die('You cannot manage Website Navigation.', '', ['response' => 403]);
    }
    ?>
    <div class="wrap">
        <h1>Website Navigation</h1>
        <p>Create the shared menu from the existing homepage links. This preserves legacy field values and any other WordPress menus.</p>
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
            <input type="hidden" name="action" value="rivington_create_navigation">
            <?php wp_nonce_field('rivington_create_navigation'); ?>
            <?php submit_button('Create Website Navigation'); ?>
        </form>
    </div>
    <?php
}

function handle_navigation_setup(): void {
    if (!current_user_can('edit_theme_options')) {
        wp_die('You cannot manage Website Navigation.', '', ['response' => 403]);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        wp_die('Submit the Website Navigation form to continue.', '', ['response' => 405]);
    }
    check_admin_referer('rivington_create_navigation');
    try {
        $menu_id = create_primary_navigation();
    } catch (\RuntimeException $error) {
        wp_die(esc_html($error->getMessage()), '', ['response' => 409, 'back_link' => true]);
    }
    wp_safe_redirect(add_query_arg('menu', $menu_id, admin_url('nav-menus.php')));
    exit;
}
