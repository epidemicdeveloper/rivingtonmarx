<?php
/**
 * Plugin Name: Rivington Marx Headless
 * Description: Studio page fields, WPGraphQL queries, editor previews and publish webhooks for the Rivington Marx frontend.
 * Version: 1.1.0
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
require_once __DIR__ . '/includes/portfolio.php';
require_once __DIR__ . '/includes/editor.php';
require_once __DIR__ . '/includes/graphql.php';
require_once __DIR__ . '/includes/webhooks.php';
require_once __DIR__ . '/includes/seed.php';
require_once __DIR__ . '/includes/portfolio-migration.php';

if (is_admin()) {
    require_once __DIR__ . '/includes/admin-import.php';
    require_once __DIR__ . '/includes/portfolio-admin.php';
}

if (defined('WP_CLI') && WP_CLI) {
    require_once __DIR__ . '/includes/import.php';
    require_once __DIR__ . '/includes/portfolio-cli.php';
}
