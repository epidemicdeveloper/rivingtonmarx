<?php

namespace Rivington\Headless;

const PRIMARY_NAVIGATION_NAME = 'Website Navigation';
const PRIMARY_NAVIGATION_LOCK = 'rivington_primary_navigation_setup_lock';

/** Seed the central source once. Later edits belong to the native menu editor. */
function create_primary_navigation(): int {
    $active_id = primary_navigation_id();
    if ($active_id) {
        return $active_id;
    }
    $items = navigation_seed()['items'] ?? [];
    if (!$items) {
        throw new \RuntimeException('The website navigation seed is missing. Update the Rivington Headless plugin.');
    }
    if (!add_option(PRIMARY_NAVIGATION_LOCK, (string) time(), '', false)) {
        throw new \RuntimeException('Website Navigation setup is already in progress.');
    }

    $created_id = 0;
    try {
        $active_id = primary_navigation_id();
        if ($active_id) {
            return $active_id;
        }
        if (wp_get_nav_menu_object(PRIMARY_NAVIGATION_NAME)) {
            throw new \RuntimeException('A menu named Website Navigation already exists. Rename it before creating the starter menu.');
        }
        $home = import_existing_page('index');
        $menu = wp_create_nav_menu(PRIMARY_NAVIGATION_NAME);
        if (is_wp_error($menu)) {
            throw new \RuntimeException($menu->get_error_message());
        }
        $created_id = (int) $menu;
        $position = 0;
        foreach ($items as $item) {
            $parent_id = create_navigation_item($created_id, $item, $home, 0, ++$position);
            foreach ($item['children'] ?? [] as $child) {
                create_navigation_item($created_id, $child, $home, $parent_id, ++$position);
            }
        }
        if (!update_option(PRIMARY_NAVIGATION_OPTION, $created_id, false)) {
            throw new \RuntimeException('The new Website Navigation menu could not be selected.');
        }
        return $created_id;
    } catch (\Throwable $error) {
        // Discard only a menu created by this incomplete setup.
        if ($created_id) {
            wp_delete_nav_menu($created_id);
        }
        throw $error;
    } finally {
        delete_option(PRIMARY_NAVIGATION_LOCK);
    }
}

function create_navigation_item(int $menu_id, array $item, int $home, int $parent, int $position): int {
    $legacy = $item['legacy'] ?? [];
    $label = navigation_legacy_value($home, $legacy['label'] ?? null) ?: $item['label'];
    $href = safe_href(navigation_legacy_value($home, $legacy['href'] ?? null)) ?: safe_href($item['href']);
    $label = navigation_label($label);
    if ($label === '' || $href === '') {
        throw new \RuntimeException('A starter navigation item is missing a valid label or destination.');
    }

    $role = $item['role'] ?? '';
    $args = [
        'menu-item-title' => $label,
        'menu-item-type' => 'custom',
        'menu-item-url' => $href,
        'menu-item-status' => 'publish',
        'menu-item-parent-id' => $parent,
        'menu-item-position' => $position,
        'menu-item-classes' => !$parent && in_array($role, NAVIGATION_ROLES, true) ? 'rivington-' . $role : '',
    ];
    $page_id = navigation_seed_page_id($href);
    if ($page_id) {
        $args['menu-item-type'] = 'post_type';
        $args['menu-item-object'] = 'page';
        $args['menu-item-object-id'] = $page_id;
    }

    $id = wp_update_nav_menu_item($menu_id, 0, $args);
    if (is_wp_error($id) || !$id) {
        throw new \RuntimeException('Could not create navigation item: ' . $label);
    }
    return (int) $id;
}

function navigation_legacy_value(int $home, ?string $key): string {
    return $home && $key !== null ? (string) get_post_meta($home, field_name($key), true) : '';
}

function navigation_seed_page_id(string $href): int {
    if ($href === '/' || !valid_path($href)) {
        return 0;
    }
    foreach (content_definitions() as $source => $definition) {
        if ($definition['path'] === $href) {
            return import_existing_page($source);
        }
    }
    return 0;
}
