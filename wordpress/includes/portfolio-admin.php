<?php

namespace Rivington\Headless;

const PORTFOLIO_ADMIN_PAGE = 'rivington-portfolio-migration';

add_action('admin_menu', static function (): void {
    add_submenu_page(
        'edit.php?post_type=' . PORTFOLIO_TYPE,
        'Portfolio migration',
        'Migration',
        'manage_options',
        PORTFOLIO_ADMIN_PAGE,
        __NAMESPACE__ . '\render_portfolio_migration'
    );
});
add_action('admin_post_rivington_portfolio_migrate', __NAMESPACE__ . '\handle_portfolio_migration');
add_action('admin_post_rivington_portfolio_cutover', __NAMESPACE__ . '\handle_portfolio_cutover');

function portfolio_migration_url(): string {
    return add_query_arg(['post_type' => PORTFOLIO_TYPE, 'page' => PORTFOLIO_ADMIN_PAGE], admin_url('edit.php'));
}

function render_portfolio_migration(): void {
    if (!current_user_can('manage_options')) {
        wp_die('You cannot manage the Portfolio migration.', '', ['response' => 403]);
    }

    $checked = isset($_GET['check']);
    $remaining = null;
    $error = null;
    if ($checked || isset($_GET['saved'])) {
        try {
            $remaining = migrate_portfolio(true);
        } catch (\RuntimeException $failure) {
            $error = $failure->getMessage();
        }
    }
    ?>
    <div class="wrap">
        <h1>Portfolio migration</h1>
        <p>Copy saved homepage Work fields into Portfolio drafts. The existing homepage and its media are preserved.</p>
        <?php if ($error !== null) : ?>
            <div class="notice notice-error"><p><?php echo esc_html($error); ?></p></div>
        <?php elseif ($remaining !== null && !portfolio_migrated()) : ?>
            <div class="notice notice-success"><p><?php echo esc_html(sprintf('Preflight passed. %d Portfolio drafts remain to be prepared.', $remaining)); ?></p></div>
        <?php endif; ?>
        <?php if (!portfolio_migrated()) : ?>
            <p><a class="button" href="<?php echo esc_url(add_query_arg('check', '1', portfolio_migration_url())); ?>">Check existing homepage and Portfolio records</a></p>
            <?php if ($remaining !== null) : ?>
                <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                    <input type="hidden" name="action" value="rivington_portfolio_migrate">
                    <?php wp_nonce_field('rivington_portfolio_migrate'); ?>
                    <?php submit_button($remaining ? 'Prepare next draft' : 'Finalize draft migration'); ?>
                </form>
            <?php endif; ?>
        <?php else : ?>
            <p>Draft migration is complete. Review the portfolio by previewing the homepage.</p>
        <?php endif; ?>

        <h2>Public Work source</h2>
        <?php if (portfolio_public()) : ?>
            <p>The public homepage uses published Portfolio projects.</p>
        <?php elseif (portfolio_migrated()) : ?>
            <p>Public Work still uses the original homepage fields. Switch the source only after reviewing and publishing every Portfolio project.</p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="rivington_portfolio_cutover">
                <?php wp_nonce_field('rivington_portfolio_cutover'); ?>
                <?php submit_button('Switch public Work to Portfolio', 'secondary'); ?>
            </form>
        <?php else : ?>
            <p>Public Work uses the original homepage fields.</p>
        <?php endif; ?>
    </div>
    <?php
}

function verify_portfolio_admin_request(string $action): void {
    if (!current_user_can('manage_options') || !current_user_can('edit_pages')) {
        wp_die('You cannot manage the Portfolio migration.', '', ['response' => 403]);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        wp_die('Submit the Portfolio form to continue.', '', ['response' => 405]);
    }
    check_admin_referer($action);
}

function handle_portfolio_migration(): void {
    verify_portfolio_admin_request('rivington_portfolio_migrate');
    try {
        migrate_portfolio(false, null, 1);
    } catch (\RuntimeException $error) {
        wp_die(esc_html($error->getMessage()), '', ['response' => 409, 'back_link' => true]);
    }
    wp_safe_redirect(add_query_arg('saved', '1', portfolio_migration_url()));
    exit;
}

function handle_portfolio_cutover(): void {
    verify_portfolio_admin_request('rivington_portfolio_cutover');
    if (!current_user_can('publish_pages')) {
        wp_die('You cannot switch the public Work source.', '', ['response' => 403]);
    }
    try {
        cutover_portfolio();
    } catch (\RuntimeException $error) {
        wp_die(esc_html($error->getMessage()), '', ['response' => 409, 'back_link' => true]);
    }
    wp_safe_redirect(portfolio_migration_url());
    exit;
}
