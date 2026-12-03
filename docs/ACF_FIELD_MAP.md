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

## Portfolio

The ten prototype projects use the **Portfolio** custom post type. Each record owns its Work card copy, hero image, index preview, project details, gallery, and image alternative-text overrides. The Nile Nocturne retains its chapter layout. Edit these fields in **Portfolio**. WordPress page order controls the Work sequence. The first migration supports the ten existing prototype layouts. Adding an eleventh or changing a project's layout requires a template schema change.

`wordpress/portfolio-seed.json` reuses the stable numbered field names in a new ACF namespace per project. The migration copies persisted values and Media Library attachment IDs from Home into the new posts. Existing Home metadata remains available for rollback and the compatibility path. The remaining Home sections retain their existing field keys and settings.

## Shared navigation ownership

One native WordPress menu replaces duplicated stage navigation ACF controls after setup. Old ACF keys stay registered for legacy pages and rollback. The prototype stage menu, Home dialog, Portfolio and Quote shortcuts, and standard-page headers read a single normalized menu. WordPress Page links are mapped to published frontend routes. The Quote page keeps its small form header and contextual links.

## About page ownership

The About parent and its four profiles own the text slots formerly listed in the Home About tabs. The migration retains each field name, ACF key and type, and uses the stable slide index to associate the Page with the layout. Home retains the image and alternative-text fields. Published Page text is shared across both views.
