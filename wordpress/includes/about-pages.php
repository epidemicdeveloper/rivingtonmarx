<?php

namespace Rivington\Headless;

const ABOUT_PAGES_LOCK = 'rivington_about_pages_lock';
const ABOUT_SLIDE_META = '_rivington_about_slide';
const ABOUT_CONTENT_MIGRATED = 'rivington_about_content_migrated';

function about_content_migrated(): bool {
    return get_option(ABOUT_CONTENT_MIGRATED) === '1';
}

function about_slide_index(int $id): ?int {
    $value = get_post_meta($id, ABOUT_SLIDE_META, true);
    return is_scalar($value) && preg_match('/^[0-4]$/D', (string) $value) === 1 ? (int) $value : null;
}

/** @return array The original Home field definitions for one slide's text. */
function about_text_slots(int $slide): array {
    $section = 'about · slide ' . ($slide + 1);
    return array_values(array_filter(
        content_definitions()['index']['fields'] ?? [],
        static fn (array $slot): bool => ($slot['section'] ?? '') === $section && $slot['type'] !== 'image'
    ));
}

function about_home_text_keys(): array {
    $keys = [];
    for ($slide = 0; $slide <= count(about_profiles()); $slide++) {
        $keys += array_fill_keys(array_column(about_text_slots($slide), 'key'), true);
    }
    return $keys;
}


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
 * Text can be migrated separately once the About pages and Home are ready.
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
    if (about_content_migrated()) {
        return 0;
    }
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

/** Validate all destinations and values before enabling the new editor locations. */
function about_content_plan(): array {
    if (!function_exists('update_field')) {
        throw new \RuntimeException('Activate Advanced Custom Fields before moving the About text.');
    }
    $home_id = import_existing_page('index');
    if (!$home_id || !get_post_meta($home_id, SEED_COMPLETE_META, true)) {
        throw new \RuntimeException('Import and verify Home before moving the About text.');
    }
    $parent = existing_about_page('about', 0);
    if (!$parent) {
        throw new \RuntimeException('Prepare the About pages before moving the About text.');
    }
    $pages = [$parent];
    foreach (about_profiles() as $slug => $title) {
        $profile = existing_about_page($slug, $parent->ID);
        if (!$profile) {
            throw new \RuntimeException('Could not find the About profile under its original slug: ' . $title);
        }
        $pages[] = $profile;
    }
    $assigned_pages = get_posts([
        'post_type' => 'page',
        'post_status' => array_keys(get_post_stati()),
        'posts_per_page' => -1,
        'meta_key' => ABOUT_SLIDE_META,
    ]);
    $plan = [];
    foreach ($pages as $slide => $page) {
        foreach ($assigned_pages as $assigned) {
            if ($assigned->ID !== $page->ID && about_slide_index($assigned->ID) === $slide) {
                throw new \RuntimeException('About slide ' . ($slide + 1) . ' is already assigned to another page.');
            }
        }
        if (is_admin() && !current_user_can('edit_post', $page->ID)) {
            throw new \RuntimeException('You need permission to edit all five About pages.');
        }
        $existing_slide = about_slide_index($page->ID);
        if ($existing_slide !== null && $existing_slide !== $slide) {
            throw new \RuntimeException('Conflicting About slide assignment on page ' . $page->ID . '.');
        }
        $fields = [];
        $slots = about_text_slots($slide);
        if (!$slots) {
            throw new \RuntimeException('Could not find the text field definitions for About slide ' . ($slide + 1) . '.');
        }
        foreach ($slots as $slot) {
            $key = $slot['key'];
            $name = field_name($key);
            $reference = get_post_meta($page->ID, '_' . $name, true);
            $has_destination = metadata_exists('post', $page->ID, $name);
            if ($has_destination && $reference === field_key('index', $key)) {
                continue;
            }
            if (!metadata_exists('post', $home_id, $name)) {
                throw new \RuntimeException('The saved Home field is missing: ' . $name);
            }
            $value = (string) get_post_meta($home_id, $name, true);
            if ($has_destination && ($reference !== '' || get_post_meta($page->ID, $name, true) !== $value)) {
                throw new \RuntimeException('An existing field on About page ' . $page->ID . ' conflicts with ' . $name . '.');
            }
            $fields[] = [$key, $name, $value];
        }
        $plan[$page->ID] = ['slide' => $slide, 'fields' => $fields];
    }
    return $plan;
}

function migrate_about_content(bool $dry_run): int {
    if (about_content_migrated()) {
        return 0;
    }
    if ($dry_run) {
        return count(about_content_plan());
    }
    if (!add_option(ABOUT_PAGES_LOCK, (string) time(), '', false)) {
        throw new \RuntimeException('About page setup is already in progress.');
    }
    try {
        if (about_content_migrated()) {
            return 0;
        }
        $plan = about_content_plan();
        foreach ($plan as $id => $destination) {
            foreach ($destination['fields'] as [$key, $name, $value]) {
                import_field('index', $key, $id, $name, $value);
                if (get_post_meta($id, $name, true) !== $value
                    || get_post_meta($id, '_' . $name, true) !== field_key('index', $key)) {
                    throw new \RuntimeException('Could not verify copied About field ' . $name . ' on page ' . $id . '.');
                }
            }
            update_post_meta($id, ABOUT_SLIDE_META, (string) $destination['slide']);
            if (about_slide_index($id) !== $destination['slide']) {
                throw new \RuntimeException('Could not assign the About slide on page ' . $id . '.');
            }
        }
        update_option(ABOUT_CONTENT_MIGRATED, '1', false);
        if (!about_content_migrated()) {
            throw new \RuntimeException('Could not finalize the About text migration.');
        }
        queue_global_change();
        return count($plan);
    } finally {
        delete_option(ABOUT_PAGES_LOCK);
    }
}
