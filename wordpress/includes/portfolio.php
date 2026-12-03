<?php

namespace Rivington\Headless;

const PORTFOLIO_TYPE = 'rivington_portfolio';
const PORTFOLIO_SOURCE = '_rivington_portfolio_source';
const PORTFOLIO_MIGRATED = 'rivington_portfolio_migrated';
const PORTFOLIO_PUBLIC = 'rivington_portfolio_public';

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
        ],
        'public' => false,
        'show_ui' => true,
        'show_in_menu' => true,
        'menu_icon' => 'dashicons-portfolio',
        'supports' => ['title', 'page-attributes'],
        'capability_type' => 'page',
        'map_meta_cap' => true,
        // Each imported project has its own approved field layout.
        'capabilities' => ['create_posts' => 'do_not_allow'],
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
    if (!portfolio_definitions() || !function_exists('get_field')) {
        throw new \GraphQL\Error\UserError('The Portfolio content provider is temporarily unavailable.');
    }

    $posts = get_posts([
        'post_type' => PORTFOLIO_TYPE,
        'post_status' => $preview ? ['publish', 'draft', 'pending', 'private', 'future'] : ['publish'],
        'posts_per_page' => -1,
        'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC'],
        'update_post_term_cache' => false,
    ]);

    $projects = [];
    foreach ($posts as $post) {
        $slug = portfolio_slug($post->ID);
        $definition = portfolio_definitions()[$slug] ?? null;
        $public = $post->post_status === 'publish' && $post->post_password === '';
        if ($definition === null || isset($projects[$slug])
            || (!$public && !($preview && current_user_can('edit_post', $post->ID)))) {
            continue;
        }
        $source = portfolio_source_key($slug);
        $projects[$slug] = [
            'slug' => $slug,
            'fields' => array_map(
                static fn (array $slot): array => graphql_field($post->ID, $source, $slot),
                $definition['fields']
            ),
        ];
    }

    return array_values($projects);
}
