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
