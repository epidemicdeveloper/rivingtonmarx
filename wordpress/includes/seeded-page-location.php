<?php

namespace Rivington\Headless;

final class Seeded_Page_Location extends \ACF_Location {
    public function initialize() {
        $this->name = 'rivington_source';
        $this->label = 'Rivington Marx layout';
        $this->category = 'post';
        $this->object_type = 'post';
    }

    public function match($rule, $screen, $field_group) {
        $id = absint($screen['post_id'] ?? 0);
        if ($id === 0) {
            return false;
        }
        $slide = about_content_migrated() ? about_slide_index($id) : null;
        if ($slide !== null) {
            return $this->compare_to_rule('about-slide-' . $slide, $rule);
        }
        $post = get_post($id);
        $source = get_post_type($id) === PORTFOLIO_TYPE
            ? (portfolio_layout($id)['source'] ?? '')
            : source_key($id);
        if ($source === 'standard' && $post instanceof \WP_Post && is_work_page($post)) {
            $source = WORK_SEO_SOURCE;
        }
        return $this->compare_to_rule($source, $rule);
    }

    public function get_values($rule) {
        $layouts = array_map(static fn (array $page): string => $page['title'], content_definitions());
        if (about_content_migrated()) {
            foreach (array_merge(['About'], array_values(about_profiles())) as $slide => $title) {
                $layouts['about-slide-' . $slide] = $title;
            }
        }
        foreach (portfolio_definitions() as $slug => $project) {
            $layouts[portfolio_source_key($slug)] = $project['title'];
        }
        $layouts[PORTFOLIO_PROJECT_LAYOUT] = 'Portfolio Project';
        $layouts[WORK_SEO_SOURCE] = 'Work SEO';
        return $layouts;
    }
}
