<?php

namespace Rivington\Headless;

\WP_CLI::add_command('rivington import', __NAMESPACE__ . '\\import_seed');

/**
 * Load the versioned Study 10 content into native WordPress Pages and the Media Library.
 *
 * ## OPTIONS
 *
 * --assets-dir=<path>
 * : Absolute or working-directory-relative path to the repository's assets directory.
 *
 * [--dry-run]
 * : Validate the content, local image files and existing slug ownership without writing.
 *
 * [--publish]
 * : Publish newly created pages after all fields and assets are imported. Existing pages are untouched.
 * [--isolate-slugs]
 * : Use separate WordPress draft slugs when existing pages use the same slug. Frontend paths retain their approved values.
 */
function import_seed(array $args, array $options): void {
    if (!function_exists('update_field')) {
        \WP_CLI::error('Activate Advanced Custom Fields before importing.');
    }

    $definitions = content_definitions();
    $assets_dir = realpath($options['assets-dir'] ?? '');
    $isolate_slugs = isset($options['isolate-slugs']);
    if (!$definitions || !$assets_dir || !is_dir($assets_dir)) {
        \WP_CLI::error('Install the plugin with content-seed.json and provide a readable assets directory.');
    }

    if (isset($options['dry-run'])) {
        try {
            validate_import($definitions, $assets_dir, $isolate_slugs);
        } catch (\RuntimeException $error) {
            \WP_CLI::error($error->getMessage());
        }
        \WP_CLI::success(sprintf('Validated %d source pages and their local image files.', count($definitions)));
        return;
    }

    if (!add_option(IMPORT_LOCK, (string) time(), '', false)) {
        \WP_CLI::error('Another Rivington import owns the lock. Confirm that it has stopped before clearing the stale option.');
    }

    try {
        validate_import($definitions, $assets_dir, $isolate_slugs);
        write_import($definitions, $assets_dir, isset($options['publish']), $isolate_slugs, [\WP_CLI::class, 'log']);
    } catch (\RuntimeException $error) {
        $message = $error->getMessage();
    } finally {
        delete_option(IMPORT_LOCK);
    }
    if (isset($message)) {
        \WP_CLI::error($message);
    }
    \WP_CLI::success('Study 10 content import finished.');
}

