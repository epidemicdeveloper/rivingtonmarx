<?php

namespace Rivington\Headless;

const ABOUT_PAGES_LOCK = 'rivington_about_pages_lock';

/** @return array<string, string> The profile titles and stable starter slugs. */
function about_profiles(): array {
    return [
        'troy-rivington' => 'Troy Rivington',
        'chandra-marx' => 'Chandra Marx',
        'annie-martin' => 'Annie Martin',
        'eric-knuth' => 'Eric Knuth',
    ];
}

function existing_about_page(string $slug, int $parent): ?\WP_Post {
    $pages = get_posts([
        'post_type' => 'page',
        'post_status' => array_keys(get_post_stati()),
        'post_parent' => $parent,
        'post_name__in' => [$slug],
        'posts_per_page' => 2,
    ]);
    $page = $pages[0] ?? null;
    if (count($pages) > 1 || ($page && (
        source_key($page->ID) !== 'standard' || in_array($page->post_status, ['trash', 'auto-draft'], true)
    ))) {
        throw new \RuntimeException(sprintf(
            'Review the existing "%s" page in WordPress. Only included standard pages can be reused.',
            $slug
        ));
    }
    return $page;
}

/**
 * Prepare the About hierarchy once. Never modify, reparent, or publish existing records.
 * The prototype's About copy and photos remain in Home; these pages own URLs and SEO.
 */
function prepare_about_pages(bool $dry_run): int {
    if ($dry_run) {
        return run_about_pages_setup(true);
    }
    if (!add_option(ABOUT_PAGES_LOCK, (string) time(), '', false)) {
        throw new \RuntimeException('About page setup is already in progress.');
    }
    try {
        return run_about_pages_setup(false);
    } finally {
        delete_option(ABOUT_PAGES_LOCK);
    }
}

function run_about_pages_setup(bool $dry_run): int {
    $parent = existing_about_page('about', 0);
    $missing = [];
    foreach (about_profiles() as $slug => $title) {
        if (!$parent || !existing_about_page($slug, $parent->ID)) {
            $missing[$slug] = $title;
        }
    }
    $count = count($missing) + ($parent ? 0 : 1);
    if ($dry_run || !$count) {
        return $count;
    }
    $parent_id = $parent?->ID ?? insert_about_page('about', 'About the Rivington Marx Team', 0);
    foreach ($missing as $slug => $title) {
        insert_about_page($slug, $title, $parent_id);
    }
    return $count;
}

function insert_about_page(string $slug, string $title, int $parent): int {
    $id = wp_insert_post([
        'post_type' => 'page',
        'post_status' => 'draft',
        'post_title' => $title,
        'post_name' => $slug,
        'post_parent' => $parent,
        'meta_input' => [SOURCE_META => 'standard'],
    ], true);
    if (is_wp_error($id) || !$id) {
        throw new \RuntimeException('Could not create About draft: ' . $title);
    }
    return (int) $id;
}
