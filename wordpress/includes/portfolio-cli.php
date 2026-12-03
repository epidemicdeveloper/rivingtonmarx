<?php

namespace Rivington\Headless;

/**
 * Copy existing homepage Work fields into editable Portfolio drafts.
 *
 * ## OPTIONS
 *
 * [--dry-run]
 * : Check for missing fields, media or conflicting posts without writing.
 */
function cli_migrate_portfolio(array $args, array $options): void {
    $dry_run = isset($options['dry-run']);
    try {
        $count = migrate_portfolio($dry_run, [\WP_CLI::class, 'log']);
    } catch (\RuntimeException $error) {
        \WP_CLI::error($error->getMessage());
        return;
    }
    \WP_CLI::success($dry_run
        ? sprintf('%d Portfolio drafts to prepare.', $count)
        : sprintf('Prepared %d Portfolio drafts. Existing homepage content was preserved.', $count));
}

/** Switch public Work to the already published and verified Portfolio projects. */
function cli_cutover_portfolio(): void {
    try {
        cutover_portfolio();
    } catch (\RuntimeException $error) {
        \WP_CLI::error($error->getMessage());
        return;
    }
    \WP_CLI::success('The public homepage now reads Portfolio posts.');
}

\WP_CLI::add_command('rivington migrate-portfolio', __NAMESPACE__ . '\cli_migrate_portfolio');
\WP_CLI::add_command('rivington portfolio-cutover', __NAMESPACE__ . '\cli_cutover_portfolio');
