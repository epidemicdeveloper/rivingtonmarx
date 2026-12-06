<?php
/**
 * Plugin Name: Rivington Marx Headless
 * Description: Studio page fields, WPGraphQL queries, editor previews and publish webhooks for the Rivington Marx frontend.
 * Version: 1.6.2
 * Requires at least: 6.6
 * Requires PHP: 8.1
 * Text Domain: rivington-headless
 */

namespace Rivington\Headless;

if (!defined('ABSPATH')) {
    exit;
}

require_once __DIR__ . '/includes/settings.php';
require_once __DIR__ . '/includes/content.php';
require_once __DIR__ . '/includes/navigation.php';
require_once __DIR__ . '/includes/portfolio.php';
require_once __DIR__ . '/includes/editor.php';
require_once __DIR__ . '/includes/page-preview.php';
require_once __DIR__ . '/includes/graphql.php';
require_once __DIR__ . '/includes/webhooks.php';
require_once __DIR__ . '/includes/seed.php';
require_once __DIR__ . '/includes/navigation-setup.php';
require_once __DIR__ . '/includes/portfolio-migration.php';
require_once __DIR__ . '/includes/about-pages.php';

if (is_admin()) {
    require_once __DIR__ . '/includes/admin-import.php';
    require_once __DIR__ . '/includes/portfolio-admin.php';
    require_once __DIR__ . '/includes/navigation-admin.php';
    require_once __DIR__ . '/includes/about-admin.php';
}

if (defined('WP_CLI') && WP_CLI) {
    require_once __DIR__ . '/includes/import.php';
    require_once __DIR__ . '/includes/portfolio-cli.php';
    \WP_CLI::add_command('rivington prepare-about-pages', static function (array $args, array $options): void {
        $dry_run = isset($options['dry-run']);
        try {
            $count = prepare_about_pages($dry_run);
        } catch (\RuntimeException $error) {
            \WP_CLI::error($error->getMessage());
            return;
        }
        \WP_CLI::success(sprintf($dry_run ? '%d About drafts would be created.' : 'Prepared %d About drafts.', $count));
    }, ['synopsis' => '[--dry-run]']);
    \WP_CLI::add_command('rivington move-about-content', static function (array $args, array $options): void {
        $dry_run = isset($options['dry-run']);
        try {
            $count = migrate_about_content($dry_run);
        } catch (\RuntimeException $error) {
            \WP_CLI::error($error->getMessage());
            return;
        }
        \WP_CLI::success(sprintf($dry_run ? '%d About pages would receive text.' : 'Moved About text to %d pages.', $count));
    }, ['synopsis' => '[--dry-run]']);
    \WP_CLI::add_command('rivington create-navigation', static function (): void {
        try {
            $id = create_primary_navigation();
        } catch (\RuntimeException $error) {
            \WP_CLI::error($error->getMessage());
            return;
        }
        \WP_CLI::success(sprintf('Website Navigation menu %d is ready.', $id));
    });
}
