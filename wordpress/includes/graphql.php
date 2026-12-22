<?php

namespace Rivington\Headless;

add_action('graphql_register_types', __NAMESPACE__ . '\\register_graphql_types');
add_filter('application_password_is_api_request', static function (bool $is_api): bool {
    return $is_api || (function_exists('is_graphql_http_request') && is_graphql_http_request());
});

function register_graphql_types(): void {
    register_graphql_object_type('RivingtonField', [
        'fields' => [
            'key' => ['type' => ['non_null' => 'String']],
            'value' => ['type' => ['non_null' => 'String']],
            'alt' => ['type' => 'String'],
            'width' => ['type' => 'Int'],
            'height' => ['type' => 'Int'],
        ],
    ]);
    register_graphql_object_type('RivingtonPortfolioProject', [
        'fields' => [
            'slug' => ['type' => ['non_null' => 'String']],
            'templateSlug' => ['type' => 'String'],
            'path' => ['type' => ['non_null' => 'String']],
            'fields' => ['type' => ['non_null' => ['list_of' => ['non_null' => 'RivingtonField']]]],
        ],
    ]);
    register_graphql_object_type('RivingtonPage', [
        'fields' => [
            'databaseId' => ['type' => ['non_null' => 'Int']],
            'sourceKey' => ['type' => ['non_null' => 'String']],
            'path' => ['type' => ['non_null' => 'String']],
            'title' => ['type' => ['non_null' => 'String']],
            'description' => ['type' => ['non_null' => 'String']],
            'fields' => ['type' => ['non_null' => ['list_of' => ['non_null' => 'RivingtonField']]]],
            'portfolio' => [
                'type' => ['list_of' => ['non_null' => 'RivingtonPortfolioProject']],
                'description' => 'The ordered Portfolio for Home, or the single project for a Work detail route.',
                'resolve' => static fn (array $page): ?array => match ($page['sourceKey']) {
                    'index' => graphql_portfolio($page['isPreview']),
                    'portfolio' => $page['portfolio'],
                    default => null,
                },
            ],
        ],
    ]);
    register_graphql_object_type('RivingtonAboutSlide', [
        'fields' => [
            'index' => ['type' => ['non_null' => 'Int']],
            'path' => ['type' => ['non_null' => 'String']],
            'fields' => ['type' => ['non_null' => ['list_of' => ['non_null' => 'RivingtonField']]]],
        ],
    ]);
    register_graphql_field('RootQuery', 'rivingtonAboutSlides', [
        'type' => ['list_of' => ['non_null' => 'RivingtonAboutSlide']],
        'description' => 'The published About slide copy and current WordPress page paths.',
        'resolve' => static fn (): ?array => graphql_about_slides(),
    ]);
    register_graphql_object_type('RivingtonRoute', [
        'fields' => [
            'path' => ['type' => ['non_null' => 'String']],
            'modifiedAt' => ['type' => 'String'],
        ],
    ]);
    register_graphql_object_type('RivingtonRoutePageInfo', [
        'fields' => [
            'endCursor' => ['type' => 'String'],
            'hasNextPage' => ['type' => ['non_null' => 'Boolean']],
        ],
    ]);
    register_graphql_object_type('RivingtonRouteConnection', [
        'fields' => [
            'nodes' => ['type' => ['non_null' => ['list_of' => ['non_null' => 'RivingtonRoute']]]],
            'pageInfo' => ['type' => ['non_null' => 'RivingtonRoutePageInfo']],
        ],
    ]);

    register_graphql_field('RootQuery', 'rivingtonPage', [
        'type' => 'RivingtonPage',
        'description' => 'A public headless page or a saved preview for an authenticated editor.',
        'args' => [
            'path' => ['type' => ['non_null' => 'String']],
            'draftId' => ['type' => 'Int'],
            'revisionId' => ['type' => 'Int'],
        ],
        'resolve' => static function ($root, array $args): ?array {
            $path = $args['path'];
            if (!valid_path($path)) {
                return null;
            }
            $revision = null;
            if (isset($args['draftId'])) {
                $id = $args['draftId'];
                if ($id < 1 || !is_user_logged_in() || !current_user_can('edit_post', $id)) {
                    return null;
                }
                $post = get_post($id);
                if (!$post instanceof \WP_Post || !in_array($post->post_status, ['draft', 'pending', 'private', 'publish', 'future'], true)) {
                    return null;
                }
                if (page_path($post, true) !== $path) {
                    return null;
                }
                if (isset($args['revisionId'])) {
                    $revision = page_preview_autosave($id, $args['revisionId']);
                    if (!$revision) {
                        return null;
                    }
                }
            } else {
                if (isset($args['revisionId'])) {
                    return null;
                }
                $post = portfolio_slug_from_path($path) !== null
                    ? published_portfolio_at_path($path)
                    : published_page_at_path($path);
            }
            if (!$post) {
                return null;
            }
            $preview = isset($args['draftId']);
            return $post->post_type === PORTFOLIO_TYPE
                ? graphql_portfolio_page($post, $preview, $revision)
                : graphql_page($post, $path, $preview, $revision);
        },
    ]);
    register_graphql_field('RootQuery', 'rivingtonRoutes', [
        'type' => 'RivingtonRouteConnection',
        'description' => 'A cursor-paginated list of public headless routes.',
        'args' => [
            'first' => ['type' => ['non_null' => 'Int']],
            'after' => ['type' => 'String'],
        ],
        'resolve' => static function ($root, array $args): array {
            return graphql_routes($args['first'], $args['after'] ?? null);
        },
    ]);
    register_graphql_field('RootQuery', 'rivingtonRedirect', [
        'type' => 'String',
        'description' => 'The current public route following a previous published slug.',
        'args' => ['path' => ['type' => ['non_null' => 'String']]],
        'resolve' => static function ($root, array $args): ?string {
            return redirect_destination($args['path']);
        },
    ]);
}

function published_pages(array $args): array {
    $query = new \WP_Query($args + [
        'post_type' => 'page',
        'post_status' => 'publish',
        'has_password' => false,
        'posts_per_page' => -1,
        'ignore_sticky_posts' => true,
        'no_found_rows' => true,
        'update_post_term_cache' => false,
        'meta_query' => [['key' => SOURCE_META, 'compare' => 'EXISTS']],
    ]);

    return $query->posts;
}

function published_page_at_path(string $path): ?\WP_Post {
    if ($path === '/') {
        $home_key = null;
        foreach (content_definitions() as $key => $definition) {
            if ($definition['path'] === '/') {
                $home_key = $key;
                break;
            }
        }
        if ($home_key === null) {
            return null;
        }
        $args = ['meta_query' => [['key' => SOURCE_META, 'value' => $home_key]]];
    } else {
        $args = ['post_name__in' => [basename($path)]];
    }

    $standard = null;
    foreach (published_pages($args) as $post) {
        if (page_path($post) === $path) {
            if (source_key($post->ID) !== 'standard') {
                return $post;
            }
            $standard ??= $post;
        }
    }
    foreach (content_definitions() as $source => $definition) {
        if ($definition['path'] !== $path || $path === '/') {
            continue;
        }
        foreach (published_pages(['meta_query' => [['key' => SOURCE_META, 'value' => $source]]]) as $post) {
            if (page_path($post) === $path) {
                return $post;
            }
        }
        break;
    }
    return $standard;
}

function graphql_page(\WP_Post $post, string $path, bool $preview = false, ?\WP_Post $revision = null): array {
    $source = source_key($post->ID);
    $definition = content_definitions()[$source] ?? null;
    $content = $revision ?? $post;
    $values = $revision ? revision_page_fields($post->ID, $revision) : [];
    if ($source !== 'standard' && !function_exists('get_field')) {
        throw new \GraphQL\Error\UserError('The page content provider is temporarily unavailable.');
    }
    $about_index = $source === 'standard' && about_content_migrated() ? about_slide_index($post->ID) : null;
    if ($source === 'standard' && $path === PORTFOLIO_PATH) {
        $source = 'work';
        $fields = function_exists('get_field') ? graphql_work_seo_fields($post->ID, $values) : [];
    } elseif ($about_index !== null) {
        $source = 'about-' . $about_index;
        $fields = graphql_about_fields($post->ID, $about_index, $values);
    } elseif ($source === 'standard') {
        $fields = [
            ['key' => 'heading', 'value' => wp_strip_all_tags($content->post_title)],
            ['key' => 'body', 'value' => rich_markup(wpautop($content->post_content))],
        ];
    } else {
        $fields = array_map(static function (array $slot) use ($post, $source, $values): array {
            return graphql_field($post->ID, $source, $slot, $values);
        }, $definition['fields']);
    }

    return [
        'databaseId' => $post->ID,
        'sourceKey' => $source,
        'isPreview' => $preview,
        'path' => $path,
        'title' => wp_strip_all_tags($content->post_title),
        'description' => wp_strip_all_tags($content->post_excerpt ?: ($definition['description'] ?? '')),
        'fields' => $fields,
    ];
}

function graphql_work_seo_fields(int $id, array $values): array {
    $fields = [];
    foreach (work_seo_slots() as $slot) {
        $field = graphql_field($id, WORK_SEO_SOURCE, $slot, $values);
        if ($field['value'] !== '') {
            $fields[] = $field;
        }
    }
    return $fields;
}

function graphql_about_fields(int $post_id, int $index, array $values = []): array {
    if (!function_exists('get_field')) {
        throw new \GraphQL\Error\UserError('The page content provider is temporarily unavailable.');
    }
    return array_map(static fn (array $slot): array => graphql_field($post_id, 'index', $slot, $values), about_text_slots($index));
}

function graphql_about_slides(): ?array {
    if (!about_content_migrated()) {
        return null;
    }
    $slides = [];
    foreach (published_pages(['meta_query' => [
        ['key' => SOURCE_META, 'value' => 'standard'],
        ['key' => ABOUT_SLIDE_META, 'compare' => 'EXISTS'],
    ]]) as $post) {
        $index = about_slide_index($post->ID);
        $path = page_path($post);
        if ($index !== null && $path !== null && !isset($slides[$index])) {
            $slides[$index] = ['index' => $index, 'path' => $path, 'fields' => graphql_about_fields($post->ID, $index)];
        }
    }
    return array_values($slides);
}

function graphql_field(int $post_id, string $source, array $slot, array $values = []): array {
    $key = $slot['key'];
    $field = field_key($source, $key);
    $raw = $values[$field] ?? get_field($field, $post_id, false);
    if ($slot['type'] === 'image') {
        return graphql_image($post_id, $source, $slot, absint($raw), $values);
    }

    $value = is_scalar($raw) ? (string) $raw : '';
    $normalized = match ($slot['type']) {
        'inline' => inline_markup($value),
        'wysiwyg' => rich_markup($value),
        'textarea' => sanitize_textarea_field($value),
        'typeform_embed' => typeform_live_id($value),
        'google_map_embed' => google_map_embed_url($value),
        'true_false' => $value === '1' ? '1' : '0',
        'url' => safe_href($value),
        default => sanitize_text_field($value),
    };

    return ['key' => $key, 'value' => $normalized];
}

function google_map_embed_url(string $snippet): string {
    $tags = new \WP_HTML_Tag_Processor($snippet);
    if (!$tags->next_tag('IFRAME')) {
        return '';
    }
    $url = $tags->get_attribute('src');
    return is_string($url) && preg_match('~\Ahttps://www\.google\.com/maps/embed\?pb=[^\s<>"\x27\\\\]+\z~D', $url)
        ? $url
        : '';
}

function typeform_live_id(string $snippet): string {
    $tags = new \WP_HTML_Tag_Processor($snippet);
    while ($tags->next_tag('DIV')) {
        $id = $tags->get_attribute('data-tf-live');
        if ($id !== null) {
            return is_string($id) && preg_match('/\A[A-Za-z0-9_-]{1,32}\z/', $id) ? $id : '';
        }
    }
    return '';
}

function graphql_image(int $post_id, string $source, array $slot, int $attachment, array $values = []): array {
    $key = $slot['key'];
    $image = $attachment === 0 ? false : wp_get_attachment_image_src($attachment, 'full');
    if ($image === false) {
        return ['key' => $key, 'value' => '', 'alt' => ''];
    }

    $field = field_key($source, '#alt:' . $key);
    $alt = (string) ($values[$field] ?? get_field($field, $post_id, false));
    if ($alt === '') {
        $decorative_default = array_key_exists('alt', $slot) && $slot['alt'] === '' && get_post_meta($attachment, ASSET_PATH_META, true) === $slot['value'];
        $alt = $decorative_default ? '' : (string) get_post_meta($attachment, '_wp_attachment_image_alt', true);
    }

    return [
        'key' => $key,
        'value' => esc_url_raw($image[0], ['http', 'https']),
        'alt' => sanitize_text_field($alt),
        'width' => (int) $image[1],
        'height' => (int) $image[2],
    ];
}

function graphql_routes(int $first, ?string $after): array {
    if ($first < 1 || $first > 100) {
        throw new \GraphQL\Error\UserError('Request between 1 and 100 routes.');
    }
    $cursor = $after === null ? '0' : base64_decode($after, true);
    if ($cursor === false || strlen($cursor) > 19 || !ctype_digit($cursor)) {
        throw new \GraphQL\Error\UserError('Invalid route cursor.');
    }

    $where_filter = static function (string $where, \WP_Query $query) use ($cursor): string {
        global $wpdb;
        if ($query->get('rivington_route_cursor')) {
            $where .= $wpdb->prepare(" AND {$wpdb->posts}.ID > %d", (int) $cursor);
        }
        return $where;
    };

    add_filter('posts_where', $where_filter, 10, 2);
    try {
        $args = [
            'rivington_route_cursor' => true,
            'posts_per_page' => $first + 1,
            'orderby' => 'ID',
            'order' => 'ASC',
        ];
        $pages = published_pages($args);
        $projects = published_portfolio_projects($args);
        $posts = array_merge($pages, $projects);
        usort($posts, static fn (\WP_Post $left, \WP_Post $right): int => $left->ID <=> $right->ID);
    } finally {
        remove_filter('posts_where', $where_filter, 10);
    }

    $nodes = [];
    $end_cursor = null;
    foreach (array_slice($posts, 0, $first) as $post) {
        $end_cursor = base64_encode((string) $post->ID);
        if ($post->post_type === PORTFOLIO_TYPE && !portfolio_project_visible($post)) {
            continue;
        }
        $path = page_path($post);
        if ($path !== null) {
            $nodes[] = ['path' => $path, 'modifiedAt' => get_post_modified_time(DATE_ATOM, true, $post) ?: null];
        }
    }

    return ['nodes' => $nodes, 'pageInfo' => ['hasNextPage' => count($posts) > $first, 'endCursor' => $end_cursor]];
}

function redirect_destination(string $path): ?string {
    if (!valid_path($path) || in_array($path, ['/', PORTFOLIO_PATH], true) || is_project_alias_path($path)) {
        return null;
    }
    $is_project = portfolio_slug_from_path($path) !== null;
    if ($is_project ? published_portfolio_at_path($path) : published_page_at_path($path)) {
        return null;
    }
    $args = [
        'orderby' => 'modified',
        'order' => 'DESC',
        'meta_query' => [['key' => PREVIOUS_PATH_META, 'value' => $path]],
    ];
    $posts = $is_project ? published_portfolio_projects($args) : published_pages($args);
    foreach ($posts as $post) {
        if ($is_project && !portfolio_project_visible($post)) {
            continue;
        }
        $new_path = page_path($post);
        if ($new_path !== null && $new_path !== $path) {
            return $new_path;
        }
    }
    return null;
}
