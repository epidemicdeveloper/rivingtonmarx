<?php

namespace Rivington\Headless;

const PORTFOLIO_LOCK = 'rivington_portfolio_migration_lock';

/** @return array<string, \WP_Post> Existing records keyed by approved seed slug. */
function existing_portfolio_projects(): array {
    $posts = get_posts([
        'post_type' => PORTFOLIO_TYPE,
        'post_status' => array_keys(get_post_stati()),
        'posts_per_page' => -1,
        'update_post_term_cache' => false,
    ]);
    $projects = [];
    $definitions = portfolio_definitions();
    foreach ($posts as $post) {
        $slug = portfolio_slug($post->ID);
        if (isset($definitions[$post->post_name]) && $slug !== $post->post_name) {
            throw new \RuntimeException(sprintf('Portfolio slug "%s" is already used by post %d.', $post->post_name, $post->ID));
        }
        if (!isset($definitions[$slug])) {
            continue;
        }
        if (isset($projects[$slug]) || $post->post_status === 'trash') {
            throw new \RuntimeException('Restore or reconcile existing Portfolio entries before migrating: ' . $slug);
        }
        $projects[$slug] = $post;
    }
    return $projects;
}

/** Copies the current saved homepage data into drafts without modifying the source. */
function migrate_portfolio(bool $dry_run, ?callable $log = null, ?int $limit = null): int {
    if (!function_exists('update_field') || !portfolio_definitions()) {
        throw new \RuntimeException('Activate Advanced Custom Fields and install the Portfolio seed file.');
    }
    if (portfolio_migrated()) {
        return 0;
    }
    if ($dry_run) {
        return count(portfolio_migration_plan());
    }
    if (!add_option(PORTFOLIO_LOCK, (string) time(), '', false)) {
        throw new \RuntimeException('Another Portfolio migration is in progress.');
    }

    try {
        // Recheck under the lock in case another migration just completed.
        if (portfolio_migrated()) {
            return 0;
        }
        $plan = portfolio_migration_plan();
        $batch = $limit === null ? $plan : array_slice($plan, 0, $limit, true);
        foreach ($batch as $slug => $project) {
            $id = $project['existing_id'];
            if (!$id) {
                $inserted = wp_insert_post(wp_slash([
                    'post_type' => PORTFOLIO_TYPE,
                    'post_status' => 'draft',
                    'post_title' => $project['title'],
                    'post_name' => $slug,
                    'menu_order' => $project['order'],
                    'meta_input' => [PORTFOLIO_SOURCE => $slug],
                ]), true);
                if (is_wp_error($inserted) || !$inserted) {
                    throw new \RuntimeException('Could not create Portfolio draft: ' . $slug);
                }
                $id = (int) $inserted;
            }
            $source = portfolio_source_key($slug);
            foreach ($project['values'] as $value) {
                if (!metadata_exists('post', $id, $value['name'])) {
                    import_field($source, $value['key'], $id, $value['name'], $value['value']);
                }
            }
            update_post_meta($id, SEED_COMPLETE_META, '1');
            if (!get_post_meta($id, SEED_COMPLETE_META, true)) {
                throw new \RuntimeException('Could not mark Portfolio draft complete: ' . $slug);
            }
            if ($log !== null) {
                $log('Prepared Portfolio project: ' . $slug);
            }
        }
        if (count($batch) === count($plan)) {
            update_option(PORTFOLIO_MIGRATED, '1', false);
            if (!portfolio_migrated()) {
                throw new \RuntimeException('Could not finalize the Portfolio migration.');
            }
        }
        return count($batch);
    } finally {
        delete_option(PORTFOLIO_LOCK);
    }
}

function portfolio_migration_plan(): array {
    $home = import_existing_page('index');
    if (!$home || !get_post_meta($home, SEED_COMPLETE_META, true)) {
        throw new \RuntimeException('Import and verify the homepage before migrating its Work fields.');
    }

    $plan = [];
    $existing = existing_portfolio_projects();
    $order = 0;
    foreach (portfolio_definitions() as $slug => $project) {
        $position = $order++;
        $id = $existing[$slug]->ID ?? 0;
        if ($id && get_post_meta($id, SEED_COMPLETE_META, true)) {
            continue;
        }
        if ($id && $existing[$slug]->post_status !== 'draft') {
            throw new \RuntimeException('The existing Portfolio entry is not a draft: ' . $slug);
        }
        $values = [];
        foreach ($project['fields'] as $slot) {
            $key = $slot['key'];
            $name = field_name($key);
            if (!metadata_exists('post', $home, $name)) {
                throw new \RuntimeException(sprintf('Saved homepage field %s is missing for %s.', $key, $slug));
            }
            $value = (string) get_post_meta($home, $name, true);
            if ($slot['type'] === 'image') {
                $value = absint($value);
                if ($value && get_post_type($value) !== 'attachment') {
                    throw new \RuntimeException(sprintf('Saved homepage image %s points to missing media for %s.', $key, $slug));
                }
                $alt_name = $name . '_alt_override';
                if (metadata_exists('post', $home, $alt_name)) {
                    $values[] = ['key' => '#alt:' . $key, 'name' => $alt_name, 'value' => (string) get_post_meta($home, $alt_name, true)];
                }
            }
            $values[] = ['key' => $key, 'name' => $name, 'value' => $value];
        }
        $plan[$slug] = ['title' => $project['title'], 'order' => $position, 'existing_id' => $id, 'values' => $values];
    }
    return $plan;
}

/** Switch public Work to Portfolio after a separate editorial publication decision. */
function cutover_portfolio(): void {
    if (!portfolio_migrated() || !portfolio_definitions()) {
        throw new \RuntimeException('Complete the Portfolio draft migration before switching public Work.');
    }
    if (portfolio_public()) {
        return;
    }
    $existing = existing_portfolio_projects();
    foreach (portfolio_definitions() as $slug => $definition) {
        $post = $existing[$slug] ?? null;
        if (!$post || $post->post_status !== 'publish' || $post->post_password !== ''
            || !get_post_meta($post->ID, SEED_COMPLETE_META, true)) {
            throw new \RuntimeException('Publish and review this project before public cutover: ' . $slug);
        }
    }
    update_option(PORTFOLIO_PUBLIC, '1', false);
    if (!portfolio_public()) {
        throw new \RuntimeException('Could not switch public Work to Portfolio.');
    }
}
