<?php

namespace Rivington\Headless;

const PRIMARY_NAVIGATION_OPTION = 'rivington_primary_navigation_id';
const NAVIGATION_ROLES = ['intro', 'work', 'about', 'services', 'contact', 'portfolio', 'quote'];

add_action('graphql_register_types', __NAMESPACE__ . '\\register_navigation_query');

function navigation_seed(): array {
    static $seed;
    if ($seed !== null) {
        return $seed;
    }

    $file = dirname(__DIR__) . '/navigation-seed.json';
    return $seed = is_readable($file) ? (json_decode(file_get_contents($file), true) ?? []) : [];
}

function primary_navigation_id(): int {
    $id = absint(get_option(PRIMARY_NAVIGATION_OPTION));
    return $id && wp_get_nav_menu_object($id) ? $id : 0;
}

function navigation_legacy_fields(string $source): array {
    return primary_navigation_id()
        ? array_fill_keys(navigation_seed()['legacyFields'][$source] ?? [], true)
        : [];
}

function navigation_label(string $value): string {
    return wp_strip_all_tags(html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
}

function register_navigation_query(): void {
    $link_fields = [
        'label' => ['type' => ['non_null' => 'String']],
        'href' => ['type' => ['non_null' => 'String']],
    ];
    register_graphql_object_type('RivingtonNavigationLink', ['fields' => $link_fields]);
    register_graphql_object_type('RivingtonNavigationItem', [
        'fields' => $link_fields + [
            'role' => ['type' => 'String'],
            'children' => ['type' => ['non_null' => ['list_of' => ['non_null' => 'RivingtonNavigationLink']]]],
        ],
    ]);
    register_graphql_field('RootQuery', 'rivingtonNavigation', [
        'type' => ['list_of' => ['non_null' => 'RivingtonNavigationItem']],
        'description' => 'Shared public website navigation. Null indicates that the menu has not been set up.',
        'resolve' => static fn (): ?array => graphql_navigation(),
    ]);
}

function navigation_destination(object $item): ?string {
    if ($item->type === 'custom') {
        // A bare anchor is always a section of the homepage, even on an interior route.
        $href = safe_href((string) $item->url);
        return str_starts_with($href, '#') ? '/' . $href : ($href !== '' ? $href : null);
    }
    if ($item->type !== 'post_type' || $item->object !== 'page') {
        return null;
    }

    $page = get_post((int) $item->object_id);
    return $page instanceof \WP_Post && $page->post_status === 'publish' && $page->post_password === ''
        ? page_path($page)
        : null;
}

function navigation_role(array $classes): ?string {
    foreach (NAVIGATION_ROLES as $role) {
        if (in_array('rivington-' . $role, $classes, true)) {
            return $role;
        }
    }
    return null;
}

function graphql_navigation(): ?array {
    $menu_id = primary_navigation_id();
    if (!$menu_id) {
        return null;
    }

    $items = wp_get_nav_menu_items($menu_id, ['post_status' => 'publish']) ?: [];
    $top_level = [];
    $children = [];
    $used_roles = [];
    foreach ($items as $item) {
        $label = navigation_label((string) $item->title);
        $href = navigation_destination($item);
        if ($label === '' || $href === null) {
            continue;
        }
        $parent = (int) $item->menu_item_parent;
        if ($parent) {
            $children[$parent][] = ['label' => $label, 'href' => $href];
            continue;
        }

        $role = navigation_role((array) $item->classes);
        if ($role !== null && isset($used_roles[$role])) {
            $role = null;
        }
        if ($role !== null) {
            $used_roles[$role] = true;
        }
        $top_level[(int) $item->ID] = ['label' => $label, 'href' => $href, 'role' => $role];
    }

    foreach ($top_level as $id => &$item) {
        $item['children'] = $children[$id] ?? [];
    }
    unset($item);
    return array_values($top_level);
}
