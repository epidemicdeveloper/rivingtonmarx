# ACF field map

`wordpress/content-seed.json` records every page, frontend path, stable field key, editor-facing section and label, source value, and image alternative text. Look up a page by `sourceKey`, then locate a field by `section` and `label`. The keys `field_001`, `field_002` and so on are scoped by page template. Existing keys need a migration if renamed or reassigned.

| Seed field | WordPress editing purpose | GraphQL value | Frontend rendering |
| --- | --- | --- | --- |
| `text` | Short heading, caption, button label or supporting text | String | Escaped plain text |
| `textarea` | Longer copy without formatting | String | Escaped plain text |
| `inline` | Heading or label with inline emphasis | String | Restricted inline HTML |
| `wysiwyg` | Editorial paragraphs, lists, nested headings and links | String | Sanitized editorial HTML |
| `url` | CTA, page, social or article destination | String | Validated and escaped link |
| `image` | Media Library image | URL, alt, width and height when available | Validated URL and escaped alt |

For standard pages, the app reads editable `heading` and `body` values. AIOSEO maintains SEO fields independently of the layout-specific content groups. CSS, layout settings and animation timing stay in source control.

The Home editor hides the unused Approach, Studio and Contact labels (`field_213`, `field_222`, `field_231`, `field_240`, `field_249`, `field_258`, `field_262`). The Nile Nocturne editor hides the two unused chapter labels (`field_513`, `field_517`). The plugin still registers all nine fields with their existing keys and keeps their values available to the content API. The editor can save without submitting those fields.

## Portfolio

The ten prototype projects use the **Portfolio** custom post type. Each record owns its Work card copy, hero image, index preview, project details, gallery, and image alternative-text overrides. The Nile Nocturne retains its chapter layout. Their immutable imported layout keys continue to identify the original ACF groups even if public slugs change.

New projects use the shared `portfolio-project` field group. Its stable keys include `heading`, `short`, `summary`, `hero`, `preview_image`, `focus`, `testimonial`, `attribution`, `location`, `photographer` and `body`. The hero field is required. WordPress controls public URL slugs and project order independently of the gallery.

With ACF Pro, all Portfolio posts show **Project gallery**. Each row contains an image and an optional alt-text override. Drag the rows to change the story gallery order. A blank override uses the Media Library alt text. The Work hero and Portfolio Index preview are edited separately.

An existing project opens with the gallery rows populated from its legacy image slots in their original order. Editing the page alone does not write or migrate data. Saving the project saves the repeater; saving zero rows intentionally shows just the hero in the story. Legacy values remain stored and power compatibility with older plugin or frontend versions. Without ACF Pro, the editor keeps showing the legacy image slots.

The opted-in top-level Work Page uses the separate `work-seo` ACF group. The GraphQL keys `seo_title`, `seo_description`, and `seo_image` supply landing-page metadata when the corresponding AIOSEO values are absent. These fields do not belong to individual Portfolio projects.

`wordpress/portfolio-seed.json` reuses the stable numbered field names in a new ACF namespace per project. The migration copies persisted values and Media Library attachment IDs from Home into the new posts. Existing Home metadata remains available for rollback and the compatibility path. The remaining Home sections retain their existing field keys and settings.

## Shared navigation ownership

One native WordPress menu replaces duplicated stage navigation ACF controls after setup. Old ACF keys stay registered for legacy pages and rollback. The prototype stage menu, Home dialog, Portfolio and Quote shortcuts, and standard-page headers read a single normalized menu. WordPress Page links are mapped to published frontend routes. The Quote page keeps its small form header and contextual links.

## About page ownership

The About parent and its four profiles own the text slots formerly listed in the Home About tabs. The migration retains each field name, ACF key and type, and uses the stable slide index to associate the Page with the layout. Home retains the image and alternative-text fields. Published Page text is shared across both views.
