# Source code map

All ten prototype paths render through `src/app/[[...segments]]/page.tsx`. `src/content/templates.json` holds the approved markup and home data bindings. `wordpress/content-seed.json` is the exact editable field inventory. `src/content/presentation.ts` resolves slots and `src/content/rich-text.ts` handles editor markup and URLs.

| Public URL | Content record | Styles and interactions |
| --- | --- | --- |
| `/` | Home (`index`). Intro, work, about, approach, studio, services, contact, portfolio index and project stories | `public/presentation/index.css`, `index.js`, `mobile-home.css` |
| `/services/architectural-design` | Architectural Design | `public/presentation/service-detail.css`, `service-detail.js`, `mobile-detail.css` |
| `/services/interior-design` | Interior Design | Same service gallery and chapter template |
| `/services/kitchen-design` | Kitchen Design | Same service gallery and chapter template |
| `/services/bathroom-design` | Bathroom Design | Same service gallery and chapter template |
| `/services/home-remodeling` | Home Remodeling | Same service gallery and chapter template |
| `/services/design-build` | Design Build | Same service gallery and chapter template |
| `/press` | Press and awards | Service header plus `public/presentation/press.css` |
| `/reviews` | Client Reviews | `public/presentation/reviews.css`, `reviews.js`, `mobile-detail.css` |
| `/quote` | Project inquiry and studio contact | `public/presentation/quote.css`, `quote.js`, server validation in `src/lib/quote.ts`, POST in `src/app/api/quote/route.ts` |
| Additional opted-in CMS paths | Standard heading and editorial body | Generic article in route component and `public/presentation/site.css` |

`src/lib/wordpress/content.ts` declares page, navigation-route and redirect operations. `src/lib/wordpress/seo.ts` maps AIOSEO to Next metadata. The plugin entry point `wordpress/rivington-headless.php` and modules under `wordpress/includes/` register ACF groups and schema, drives previews and queues cache refresh.


## Portfolio posts

The homepage still renders the original Work deck, Portfolio Index and project-story overlays through `getPresentation` and `public/presentation/index.js`. In the migrated WordPress model, the home GraphQL response supplies Portfolio posts in editorial order, and Next.js uses each post for its matching Work card, index preview and project gallery together. See [the ACF field map](ACF_FIELD_MAP.md) for field ownership and migration.

## Shared navigation

- `wordpress/navigation-seed.json` is generated from the homepage prototype by `scripts/extract-prototype.mjs`. It lists starter menu items and the legacy page ACF keys hidden after setup. The legacy definitions and stored values remain available for rollback.
- `wordpress/includes/navigation.php` exposes the selected native menu through `RivingtonNavigation`. `src/lib/wordpress/content.ts` validates and caches it with the shared content tag. Published WordPress Page menu items resolve to their frontend paths.
- `src/content/navigation.ts` renders the same menu into the prototype stage and homepage dialog, and adds it to standard pages. Quote retains its contextual navigation. On installations without the new menu, the earlier page templating remains available.

## About and team routes

`src/content/about.ts` maps the five approved About URLs to the original homepage About strip. `src/app/[[...segments]]/page.tsx` checks each actual WordPress page for visibility and metadata, then opens the corresponding slide in the existing homepage presentation. The biography, portraits, and adjacent images continue to come from Home’s stable ACF fields. No new layouts or duplicate biography inputs are required.

WordPress supplies the About parent and four opted-in child Pages. Use **Tools → About Pages** to check and prepare the missing draft records after the plugin update. Existing regular WordPress menu items resolve child slugs through their page hierarchy.
