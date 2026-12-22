# Source code map

All ten prototype paths render through `src/app/[[...segments]]/page.tsx`. `src/content/templates.json` holds the approved markup and home data bindings. `wordpress/content-seed.json` is the exact editable field inventory. `src/content/presentation.ts` resolves slots and `src/content/rich-text.ts` handles editor markup and URLs.

| Public URL | Content record | Styles and interactions |
| --- | --- | --- |
| `/` | Home (`index`). Intro, work, about, approach, studio, services, contact, portfolio index and project stories | `public/presentation/index.css`, `index.js`, `mobile-home.css` |
| `/work` and `/work/<slug>` | Optional top-level Work Page for landing metadata, plus individual Portfolio projects | The existing Home deck, index and project-story overlay in `public/presentation/index.js` |
| `/services/architectural-design` | Architectural Design | `public/presentation/service-detail.css`, `service-detail.js`, `mobile-detail.css` |
| `/services/interior-design` | Interior Design | Same service gallery and chapter template |
| `/services/kitchen-design` | Kitchen Design | Same service gallery and chapter template |
| `/services/bathroom-design` | Bathroom Design | Same service gallery and chapter template |
| `/services/home-remodeling` | Home Remodeling | Same service gallery and chapter template |
| `/services/design-build` | Design Build | Same service gallery and chapter template |
| `/press` | Press and awards | Service header plus `public/presentation/press.css` |
| `/reviews` | Client Reviews | `public/presentation/reviews.css`, `reviews.js`, `mobile-detail.css` |
| `/quote` | Typeform project inquiry and studio contact | `public/presentation/quote.css`, Typeform's embed script, and the Quote Page's `typeform_embed` ACF field |
| Additional opted-in CMS paths | Standard heading and editorial body | Generic article in route component and `public/presentation/site.css` |

`src/lib/wordpress/content.ts` declares page, navigation-route and redirect operations. `src/lib/wordpress/seo.ts` maps AIOSEO to Next metadata. The plugin entry point `wordpress/rivington-headless.php` and modules under `wordpress/includes/` register ACF groups and schema, drives previews and queues cache refresh.

Native Page preview is handled by `wordpress/includes/page-preview.php` and the editor script it enqueues. The existing handoff in `wordpress/includes/editor.php` signs the Page and autosave revision. `src/app/api/preview/route.ts` opens Next.js Draft Mode, and `src/lib/wordpress/content.ts` reads the authorized revision through WPGraphQL.


## Portfolio posts

The homepage and `/work` render the original Work deck, Portfolio Index and project-story overlays through `getPresentation` and `public/presentation/index.js`. The Home GraphQL response supplies Portfolio posts in editorial order. It sends the current slug separately from the imported layout key. The same project supplies its card, index entry, gallery and canonical `/work/<slug>` route. The catch-all route reads project data through the existing WordPress adapter. WordPress resolves old project slugs, signs project draft previews, and queues revalidation when a project changes. See [the ACF field map](ACF_FIELD_MAP.md) for field ownership and migration.

A top-level WordPress Page opted in at slug `work` supplies the Work landing metadata. Its Page ID connects to the existing AIOSEO REST adapter, and the GraphQL response includes Work-only ACF metadata for sites without AIOSEO. The Portfolio deck also works before that Page is published, using fallback metadata. `next.config.ts` redirects `/project` and matching one-segment aliases. The presentation script uses the active project path and browser history state to keep slide and story navigation in sync.

`wordpress/includes/editor.php` registers the ACF Pro gallery repeater, and `wordpress/includes/portfolio.php` supplies legacy rows until the first save and exports saved rows in order. `src/content/presentation.ts` uses those rows only for story galleries. The imported layouts, Work hero and index preview retain their own mappings.

## Home Contact section

`/#contact` uses the Home Page ACF tab **contact · slide 1**. `contact_phone`, `contact_email`, and `contact_address` supply display text. `contact_phone_link`, `contact_email_link`, and `contact_map_link` supply their destinations. `contact_hours_heading` and `contact_hours` supply the appointment note and the hours, one line per schedule. The Home presentation resolves these fields for the existing rail in `public/presentation/index.js`. The Quote page has its own Contact fields.

The same tab has **Studio map heading**, **Google Maps iframe code**, and **Show map in black and white**. The plugin validates the Google Maps embed and returns its URL through GraphQL. Next.js checks the URL again before rendering the fixed iframe markup. Clearing the embed hides the map and its heading.

## Shared navigation

- `wordpress/navigation-seed.json` is generated from the homepage prototype by `scripts/extract-prototype.mjs`. It lists starter menu items and the legacy page ACF keys hidden after setup. The legacy definitions and stored values remain available for rollback.
- `wordpress/includes/navigation.php` exposes the selected native menu through `RivingtonNavigation`. `src/lib/wordpress/content.ts` validates and caches it with the shared content tag. Published WordPress Page menu items resolve to their frontend paths.
- `src/content/navigation.ts` renders the same menu into the prototype stage and homepage dialog, and adds it to standard pages. Quote retains its contextual navigation. On installations without the new menu, the earlier page templating remains available.

## About and team routes

The About presentation lives in `src/content/presentation.ts` and `public/presentation/index.js`. The WordPress plugin assigns each About Page a stable slide number with `_rivington_about_slide` and returns its current hierarchical URL and text fields through `rivingtonAboutSlides`. Next.js overlays the published Page text on the existing Home layout. The site continues to read images from Home and uses `src/content/about.ts` for demo routes and legacy links.

**Tools > About Pages** prepares drafts and migrates text once. The same ACF keys are retained on the corresponding Pages. WordPress controls profile slugs and SEO, while the frontend updates browser history when the active About slide changes.

Work and About history changes request the published title and description from `/api/presentation-metadata`. The endpoint calls the same metadata resolver as direct page requests. An About profile with an empty SEO description and excerpt uses its introductory copy.
