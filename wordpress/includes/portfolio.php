<?php

namespace Rivington\Headless;

const PORTFOLIO_TYPE = 'rivington_portfolio';
const PORTFOLIO_SOURCE = '_rivington_portfolio_source';
const PORTFOLIO_MIGRATED = 'rivington_portfolio_migrated';
const PORTFOLIO_PUBLIC = 'rivington_portfolio_public';
const PORTFOLIO_PROJECT_LAYOUT = 'portfolio-project';
const PORTFOLIO_PATH = '/work';

add_action('init', __NAMESPACE__ . '\register_portfolio');

/** @return array<string, array> Project templates keyed by their seed slugs. */
function portfolio_definitions(): array {
    static $definitions;
    if ($definitions !== null) {
        return $definitions;
    }

    $definitions = [];
    $path = dirname(__DIR__) . '/portfolio-seed.json';
    if (is_readable($path)) {
        $seed = json_decode(file_get_contents($path), true);
        foreach ($seed['projects'] ?? [] as $project) {
            $definitions[$project['slug']] = $project;
        }
    }
    return $definitions;
}

function register_portfolio(): void {
    register_post_type(PORTFOLIO_TYPE, [
        'labels' => [
            'name' => 'Portfolio',
            'singular_name' => 'Portfolio project',
            'all_items' => 'Portfolio projects',
            'edit_item' => 'Edit portfolio project',
            'add_new_item' => 'Add Portfolio project',
            'new_item' => 'New Portfolio project',
        ],
        'public' => false,
        'show_ui' => true,
        'show_in_menu' => true,
        'show_in_rest' => true,
        'rest_base' => 'portfolio',
        'menu_icon' => 'dashicons-portfolio',
        'supports' => ['title', 'page-attributes'],
        'capability_type' => 'page',
        'map_meta_cap' => true,
        'rewrite' => false,
        'query_var' => false,
    ]);
}

function portfolio_source_key(string $slug): string {
    return 'portfolio-' . $slug;
}

function portfolio_slug(int $id): string {
    return get_post_type($id) === PORTFOLIO_TYPE
        ? (string) get_post_meta($id, PORTFOLIO_SOURCE, true)
        : '';
}

/** New projects use these stable editorial fields. Seeded projects keep their original groups. */
function portfolio_project_slots(): array {
    $work = 'Work and index';
    $story = 'Project story';
    $slots = [
        ['key' => 'heading', 'section' => $work, 'label' => 'Display title', 'type' => 'text'],
        ['key' => 'short', 'section' => $work, 'label' => 'Short title', 'type' => 'text'],
        ['key' => 'summary', 'section' => $work, 'label' => 'Summary', 'type' => 'textarea'],
        ['key' => 'hero', 'section' => $work, 'label' => 'Work hero photograph', 'type' => 'image', 'required' => true],
        ['key' => 'preview_image', 'section' => $work, 'label' => 'Portfolio index photograph', 'type' => 'image'],
        ['key' => 'focus', 'section' => $work, 'label' => 'Project focus', 'type' => 'text'],
        ['key' => 'testimonial', 'section' => $work, 'label' => 'Testimonial', 'type' => 'textarea'],
        ['key' => 'attribution', 'section' => $work, 'label' => 'Testimonial attribution', 'type' => 'text'],
        ['key' => 'location', 'section' => $story, 'label' => 'Location', 'type' => 'text'],
        ['key' => 'photographer', 'section' => $story, 'label' => 'Photo credit', 'type' => 'text'],
        ['key' => 'body', 'section' => $story, 'label' => 'Project story', 'type' => 'wysiwyg'],
    ];
    for ($number = 1; $number <= 8; $number++) {
        $slots[] = ['key' => 'gallery_' . $number, 'section' => 'Gallery', 'label' => 'Photograph ' . $number, 'type' => 'image'];
    }
    return $slots;
}

/** @return array{source:string, templateSlug:?string, fields:array, descriptionKey:?string}|null */
function portfolio_layout(int $id): ?array {
    $seed_slug = portfolio_slug($id);
    if ($seed_slug === '') {
        return ['source' => PORTFOLIO_PROJECT_LAYOUT, 'templateSlug' => null, 'fields' => portfolio_project_slots(), 'descriptionKey' => 'summary'];
    }
    $definition = portfolio_definitions()[$seed_slug] ?? null;
    if (!$definition) {
        return null;
    }
    return [
        'source' => portfolio_source_key($seed_slug),
        'templateSlug' => $seed_slug,
        'fields' => $definition['fields'],
        'descriptionKey' => $definition['work']['description']['$field'] ?? null,
    ];
}

function portfolio_project_path(\WP_Post $post, bool $preview = false): ?string {
    if ($post->post_type !== PORTFOLIO_TYPE || (!$preview && !portfolio_public())) {
        return null;
    }
    $seed_slug = portfolio_slug($post->ID);
    if ($seed_slug !== '' && !isset(portfolio_definitions()[$seed_slug])) {
        return null;
    }
    $slug = $post->post_name ?: ($preview ? sanitize_title($post->post_title) : '');
    $path = PORTFOLIO_PATH . '/' . $slug;
    return portfolio_slug_from_path($path) !== null ? $path : null;
}

function portfolio_slug_from_path(string $path): ?string {
    if (!str_starts_with($path, PORTFOLIO_PATH . '/') || !valid_path($path) || substr_count($path, '/') !== 2) {
        return null;
    }
    return basename($path);
}

/** @return \WP_Post[] */
function published_portfolio_projects(array $args = []): array {
    if (!portfolio_public()) {
        return [];
    }
    $query = new \WP_Query($args + [
        'post_type' => PORTFOLIO_TYPE,
        'post_status' => 'publish',
        'has_password' => false,
        'posts_per_page' => -1,
        'no_found_rows' => true,
        'update_post_term_cache' => false,
    ]);
    return $query->posts;
}

function published_portfolio_at_path(string $path): ?\WP_Post {
    $slug = portfolio_slug_from_path($path);
    if ($slug === null) {
        return null;
    }
    $post = published_portfolio_projects(['name' => $slug, 'posts_per_page' => 1])[0] ?? null;
    return $post && portfolio_project_visible($post) ? $post : null;
}

function portfolio_project_visible(\WP_Post $post): bool {
    $seed_slug = portfolio_slug($post->ID);
    if ($seed_slug !== '') {
        return isset(portfolio_definitions()[$seed_slug]);
    }
    if (!function_exists('get_field')) {
        // Let the content resolver report temporary provider failure.
        return true;
    }
    foreach (portfolio_project_slots() as $slot) {
        if ($slot['type'] !== 'image' || $slot['key'] === 'preview_image') {
            continue;
        }
        $attachment = absint(get_field(field_key(PORTFOLIO_PROJECT_LAYOUT, $slot['key']), $post->ID, false));
        if ($attachment && wp_get_attachment_image_src($attachment, 'full')) {
            return true;
        }
    }
    return false;
}

function portfolio_home_field_keys(): array {
    $keys = [];
    foreach (portfolio_definitions() as $project) {
        foreach ($project['fields'] as $slot) {
            $keys[$slot['key']] = true;
        }
    }
    return $keys;
}

function portfolio_migrated(): bool {
    return (bool) get_option(PORTFOLIO_MIGRATED);
}

function portfolio_public(): bool {
    return portfolio_migrated() && (bool) get_option(PORTFOLIO_PUBLIC);
}

/** Null keeps the existing homepage compatible until the migration is ready. */
function graphql_portfolio(bool $preview): ?array {
    if (!($preview ? portfolio_migrated() : portfolio_public())) {
        return null;
    }
    $include_migration_drafts = $preview && !portfolio_public();
    $posts = get_posts([
        'post_type' => PORTFOLIO_TYPE,
        'post_status' => $include_migration_drafts ? ['publish', 'draft', 'pending', 'private', 'future'] : ['publish'],
        'posts_per_page' => -1,
        'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC'],
        'update_post_term_cache' => false,
    ]);

    $projects = [];
    foreach ($posts as $post) {
        $public = $post->post_status === 'publish' && $post->post_password === '';
        if (!$public && !($include_migration_drafts && portfolio_slug($post->ID) !== '' && current_user_can('edit_post', $post->ID))) {
            continue;
        }
        if ($public && !portfolio_project_visible($post)) {
            continue;
        }
        $project = graphql_portfolio_project($post, $preview);
        if ($project !== null) {
            $projects[$project['slug']] ??= $project;
        }
    }

    return array_values($projects);
}

function graphql_portfolio_project(\WP_Post $post, bool $preview, ?\WP_Post $revision = null): ?array {
    $path = portfolio_project_path($post, $preview);
    $layout = portfolio_layout($post->ID);
    if ($path === null || $layout === null) {
        return null;
    }
    if (!function_exists('get_field')) {
        throw new \GraphQL\Error\UserError('The Portfolio content provider is temporarily unavailable.');
    }
    $values = $revision ? revision_page_fields($post->ID, $revision) : [];
    $fields = [];
    foreach ($layout['fields'] as $slot) {
        $field = graphql_field($post->ID, $layout['source'], $slot, $values);
        if ($field['key'] === 'heading' && $field['value'] === '') {
            $field['value'] = wp_strip_all_tags(($revision ?? $post)->post_title);
        }
        $fields[] = $field;
    }
    return ['slug' => basename($path), 'templateSlug' => $layout['templateSlug'], 'path' => $path, 'fields' => $fields];
}

function graphql_portfolio_page(\WP_Post $post, bool $preview, ?\WP_Post $revision): ?array {
    $project = graphql_portfolio_project($post, $preview, $revision);
    if ($project === null) {
        return null;
    }
    $content = $revision ?? $post;
    $values = array_column($project['fields'], 'value', 'key');
    $key = portfolio_layout($post->ID)['descriptionKey'];
    return [
        'databaseId' => $post->ID,
        'sourceKey' => 'portfolio',
        'isPreview' => $preview,
        'path' => $project['path'],
        'title' => wp_strip_all_tags($content->post_title),
        'description' => wp_strip_all_tags($content->post_excerpt ?: ($values[$key] ?? '')),
        'fields' => $project['fields'],
        'portfolio' => [$project],
    ];
}
