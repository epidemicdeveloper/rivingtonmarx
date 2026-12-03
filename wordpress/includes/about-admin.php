<?php

namespace Rivington\Headless;

const ABOUT_ADMIN_PAGE = 'rivington-about-pages';
const ABOUT_ADMIN_ACTION = 'rivington_prepare_about_pages';
const ABOUT_MOVE_ACTION = 'rivington_move_about_content';

add_action('admin_menu', static function (): void {
    add_management_page('About Pages', 'About Pages', 'manage_options', ABOUT_ADMIN_PAGE, __NAMESPACE__ . '\\render_about_pages_setup');
});
add_action('admin_post_' . ABOUT_ADMIN_ACTION, static function (): void {
    handle_about_pages_setup();
});

add_action('admin_post_' . ABOUT_MOVE_ACTION, static function (): void {
    handle_about_pages_setup(true);
});

function render_about_pages_setup(): void {
    if (!current_user_can('manage_options') || !current_user_can('edit_pages')) {
        wp_die('You cannot prepare the About pages.', '', ['response' => 403]);
    }
    $remaining = null;
    $message = '';
    try {
        $remaining = prepare_about_pages(true);
        if (!$remaining && !about_content_migrated()) {
            migrate_about_content(true);
        }
    } catch (\RuntimeException $error) {
        $message = $error->getMessage();
    }
    ?>
    <div class="wrap">
        <h1>About Pages</h1>
        <p>Prepare the About parent and four profile pages, then move their shared About text from Home.</p>
        <?php if ($message !== '') : ?>
            <div class="notice notice-error"><p><?php echo esc_html($message); ?></p></div>
        <?php elseif ($remaining) : ?>
            <p><?php echo esc_html(sprintf('%d About pages need to be created as drafts.', $remaining)); ?></p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="<?php echo esc_attr(ABOUT_ADMIN_ACTION); ?>">
                <?php wp_nonce_field(ABOUT_ADMIN_ACTION); ?>
                <?php submit_button('Prepare About drafts'); ?>
            </form>
        <?php elseif (!about_content_migrated()) : ?>
            <p>The five About pages are ready. Move their heading and copy fields to each page's editor. Photos stay on Home.</p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="<?php echo esc_attr(ABOUT_MOVE_ACTION); ?>">
                <?php wp_nonce_field(ABOUT_MOVE_ACTION); ?>
                <?php submit_button('Move About text'); ?>
            </form>
        <?php else : ?>
            <p>Edit the shared About slide text under Pages on About and each profile.</p>
        <?php endif; ?>
    </div>
    <?php
}

function handle_about_pages_setup(bool $move = false): void {
    if (!current_user_can('manage_options') || !current_user_can('edit_pages')) {
        wp_die('You cannot prepare the About pages.', '', ['response' => 403]);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        wp_die('Submit the About Pages form to continue.', '', ['response' => 405]);
    }
    check_admin_referer($move ? ABOUT_MOVE_ACTION : ABOUT_ADMIN_ACTION);
    try {
        if ($move) {
            migrate_about_content(false);
        } else {
            prepare_about_pages(false);
        }
    } catch (\RuntimeException $error) {
        wp_die(esc_html($error->getMessage()), '', ['response' => 409, 'back_link' => true]);
    }
    wp_safe_redirect(add_query_arg('page', ABOUT_ADMIN_PAGE, admin_url('tools.php')));
    exit;
}
