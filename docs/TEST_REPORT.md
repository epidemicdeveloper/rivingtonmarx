# Test report

## Quote Typeform embed

- The production build, typecheck, lint, WordPress integration suite, and all 17 Chromium tests passed. The integration fixture rendered a replacement form ID supplied by WordPress.
- The real Typeform loaded locally at 1440, 390, and 320 CSS pixels without horizontal overflow. The responsive layout test also passed at 768 pixels with a simulated embed. No form response was submitted.

Run date: December 3, 2026. Environment: Windows, Node.js 22.14.0, Next.js 16.4.6.

| Check | Result | Evidence |
| --- | --- | --- |
| Prototype and asset integrity | PASS | All 12 prototype files and 403 asset files have the same SHA-256 hashes as the preceding conversion inputs. The extractor regenerated an identical template and WordPress seed in a temporary directory. |
| Clean dependency install | PASS | `npm ci --offline --no-audit --no-fund` succeeded in a separate empty directory after adding the cached tarball URLs and integrity hashes for the two existing parser dependencies. |
| Production build | PASS | `npm run build` compiled and generated the route manifest, including all four API routes. |
| TypeScript | PASS | `npm run typecheck` exited 0 after the build. |
| Lint | PASS | `npm run lint` exited 0. |
| WordPress integration fixture | PASS | `node --test tests/integration/*.test.mjs` passed both tests. The production server exercised published content, AIOSEO metadata, protected draft preview, route redirects, outage behavior and signed invalidation. First observed content plus SEO refresh took 47 ms on the local fixture. |
| Quote delivery fixture | PASS | The production server validated submissions and forwarded the valid synthetic payload to the mocked delivery provider. |
| Chromium browser tests | PASS | `node node_modules/@playwright/test/cli.js test --project=chromium` passed 7 tests. It covered 120 route-width combinations, navigation and redirects, gallery keyboard controls, touch and landscape, motion preferences, and quote validation. |
| Chromium visual comparison | PASS | Across 20 initial desktop captures, 0.000–0.012% of pixels differed above tolerance. Across 13 matched interaction captures, 0.000–0.127% differed. Eight fully responsive mobile routes replace the prototype desktop gate. Reviews and Quote matched at 390px. |
| Automated accessibility | PASS | Axe reported zero violations across seven desktop page and interaction states. This covers the audited states and automated rules. |
| Cross-engine browser tests | BLOCKED | Firefox and WebKit executables were unavailable in this environment. |
| WordPress backend | BLOCKED | Public GraphQL and REST probes to the supplied WP Engine host timed out. Live plugin versions, schema, imported media and pages, preview, and publication freshness remain unverified. |
| Staging and production | BLOCKED | Live CMS setup and deployment were outside the authorized work. No remote changes were performed. |

See [visual QA](VISUAL_QA_REPORT.md) for browser evidence. Local fixture timings do not establish a freshness target on WP Engine.




## Live WordPress connection retest

December 3, 2026. A public GraphQL request reached the supplied WP Engine host. WPGraphQL returned `Cannot query field "rivingtonPage" on type "RootQuery".` Public schema introspection was disabled. The REST page-list request and follow-up GraphQL page-list requests timed out. This confirms a missing homepage query in the public schema as well as intermittent reachability from the test environment. The integration plugin needs to expose the Rivington page contract and the target needs published, mapped pages before live rendering can be verified. No WordPress settings or records were changed.

## WP Engine prototype draft import

The WordPress importer preflight reported no conflicts. All 19 archives imported successfully, and the subsequent preflight recognized 185 of 185 approved Media Library images. WordPress created ten prototype pages as drafts. The existing published Sample Page and draft Privacy Policy remained present.

Compared the saved ACF editor values against the versioned prototype seed on all ten drafts. All 1,220 fields matched, including 289 image placements and their alternative-text overrides. The comparison normalized editor whitespace and compared WordPress thumbnail filenames to their original asset names. This is a CMS content comparison. Next.js rendering of these remote drafts remains unverified.

## Authenticated Next.js draft preview attempt

The local production server picked up the ignored preview settings. The signed homepage preview returned 502 while Node experienced upstream connection timeouts. The separate authenticated curl probes reached the host: WPGraphQL returned a null viewer and null homepage draft, and WordPress application-password introspection returned HTTP 401 with `rest_not_logged_in`. The HTTP path therefore did not establish an authenticated WordPress user. The local signed-preview integration test passed against its fixture. Live visual comparisons remain blocked pending working application-password authentication and reliable upstream connectivity. No WordPress writes were made.

## WordPress draft rendering and visual comparison

A replacement WordPress application password authenticated after using its owner account's username. An authenticated WPGraphQL request returned all ten drafts and all 1,220 fields. No publication or WordPress content writes occurred.

| Check | Result | Evidence |
| --- | --- | --- |
| Direct Node-to-WP Engine preview | Blocked | The production build repeatedly returned HTTP 502 on signed requests. The Node transport experienced upstream connection timeouts. |
| Live preview via temporary loopback curl relay | Partial | Seven layouts rendered at 1440 and 390 CSS pixels with no missing visible images. Quote rendered but its image did not load in this run. Press entered Draft Mode and timed out on the render. Architectural Design did not complete the signed request. See `qa/live-draft/relay-measurements.json`. |
| Repeatable Next.js preview from authenticated WordPress snapshot | Pass | All ten drafts rendered through the production build's signed preview at 1440 and 390 CSS pixels. Each had one H1, noindex, no measured overflow, no detected page error, and no missing visible images. The snapshot was removed after the run. |
| Screenshot comparison with verified prototype implementation | Pass with minor pixel differences | All 20 pairs had identical dimensions. Desktop differences above the 20/255 per-channel tolerance ranged from 0.006% to 0.286%. Mobile differences ranged from 0.069% to 1.227%. The homepage had the largest difference at both widths. Only the editor's exit-preview control was hidden for comparison. See `qa/draft-snapshot/comparison.json`. |

The temporary relay and preview servers were stopped. Repeat direct preview checks from the intended frontend host before treating the WP Engine connection as reliable.

## Portfolio CPT migration

The full ten-project fixture produced an identical Work deck, Portfolio Index, project stories, and other homepage data when the production Next.js build switched from the legacy Home slots to Portfolio. The integration suite exercised editor changes, order, subsets, an empty portfolio, authorized draft reads and backwards compatibility with the existing WordPress schema. Both integration tests passed. Build, typecheck and lint passed. Prototype files and the original generated page field keys and templates were preserved.

PHP lint passed on all 14 plugin PHP files with an isolated PHP runtime. The plugin upgrade and CPT migration were not performed on WP Engine.

Fresh Chromium ran 7 of 7 E2E tests successfully. The production-build visual sweep covered 120 route/viewport combinations and generated 43 screenshots with no observed page errors, HTTP failures, layout overflow, or interaction-state errors.

An isolated WordPress, ACF and WPGraphQL run passed 20 assertions. It verified conflict preflight without writes, a one-record admin-sized batch, resumable migration, ten draft statuses, idempotence, draft authorization, parity for every GraphQL field and image, publication isolation, explicit cutover, ordering, cache invalidation, unpublishing, empty Portfolio behavior, and restoring the legacy source.

For the latest desktop homepage interaction captures, the largest pixel difference against the preserved prototype was 0.134% above the comparison tolerance, on the focused Portfolio Index state. The selected Work and project-story states measured 0.063% and 0.062%.

## WP Engine Portfolio draft migration

WordPress reported Rivington Headless 1.1.0 already installed and exposed the Portfolio migration screen. An equivalent upload was not used to replace the installed version. Preflight cleared ten projects. Draft-only mutation batches completed and the Portfolio list showed exactly ten drafts. The migration screen confirmed public Work still uses the original homepage fields.

An authenticated WPGraphQL read returned the ten Portfolio projects in prototype order. Compared all 390 fields to the previously verified live homepage Work fields, including 160 media placements, alternative text, and image dimensions. Every value matched. The public query exposed no Portfolio records. A fresh hosted Next.js screenshot run was not part of this check. The earlier production-build visual comparison covers the same template mapping and fields.

## Portfolio publication and public Work cutover

WordPress Bulk Edit confirmed ten published Portfolio posts. The migration screen confirmed that public Work uses the published Portfolio source. Anonymous WPGraphQL returned the published Home page and its ten Portfolio records in prototype order.

Compared 390 public fields and 160 image placements with the original homepage. All images and all but one text field matched. Beyond the Pale field 106 has a saved testimonial attribution ending in `reviewv2`, where the prototype version ends in `review`. That editorial value was preserved.

The local Next.js production build rendered the anonymous public payload without draft mode or browser errors. Chromium verified ten Work cards, opened every gallery, matched all ten gallery counts to the prototype, and advanced each gallery to its second image. The temporary public-content test endpoint and snapshot were removed. The public rivingtonmarx.com homepage still shows its existing frontend. This task did not deploy Next.js to the public domain.

## GitHub-backed Vercel Preview

The local riv2 source was staged without dotenv files, credentials, generated builds, import archives, or QA output. Commit `1dfb2906cc78093a1ead957d76c555990a54d916` was pushed to `preview/riv2-wordpress` in the existing GitHub repository. Vercel built it as a protected Preview.

The hosted homepage plus all nine other routes, the homepage interaction script, the logo, and robots.txt returned HTTP 200 through authenticated Vercel access. The homepage payload contained all ten Work cards, ten index previews, the expected gallery lengths, and 142 WP Engine gallery image URLs. The preview returned noindex and its robots.txt disallows crawling. These hosted checks validate the responses and data. The browser interaction suite was run in the earlier local production build.

## Central website navigation

Production build, lint, and typecheck passed. Both production-mode Node integration tests passed, including shared menu edits, item order, dropdowns, current-page state, unsafe URL rejection, cache invalidation, old-plugin fallback, and browser interactions with optional navigation items removed. Isolated WordPress with ACF and WPGraphQL passed 15 navigation assertions, including idempotent setup, existing-menu preservation, published Page mappings, slug changes, and preservation of legacy ACF values. PHP lint passed.

The original page seed and template files remain byte-identical to their approved conversion inputs. The demo renders the starter central menu. Fresh desktop and mobile captures for Home, Architectural Design and Press matched their earlier implementation above the 20/255 tolerance. The Home menu and intro states also matched. The maximum measured Reviews difference was 0.0284% of pixels.

The version 1.2.0 plugin ZIP was validated locally. The update was not deployed to WP Engine or the Vercel Preview during this implementation.

The centralized demo passed the Chromium Work, gallery, route, keyboard, and touch checks. A separate Chromium run with JavaScript disabled verified Press navigation and opening the native Services submenu to reach Interior Design.

The final full centralized-demo Chromium run passed 7 of 7 tests after the no-script viewport fix.

## Website Navigation editor on a block theme

The WordPress native menu screen checks menu or widget theme support after its load hook. Rivington Headless 1.2.1 declares menu support for an authorized request to the existing Website Navigation menu editor. The hook does not run on the public frontend. No menu records or settings are rewritten.

The core-hook regression passed five cases, covering the configured menu, an unrelated menu, an unauthorized user, a malformed menu selector, and a request without a selected menu. PHP lint, Next.js typecheck, lint, build, and both integration tests passed. The version 1.2.1 ZIP was tested for integrity. WP Engine installation was not performed.
The fresh isolated Chromium run passed all seven tests, including no-script navigation. The first run reused port 3055 and failed the no-script check before the isolated rerun.

## Prototype script hydration timing

The prototype scripts now load with Next.js `afterInteractive`. They previously could change the server-rendered presentation and document accent before React hydrated. Chromium in Next.js development mode returned HTTP 200 with React scripts delayed 700 ms, zero hydration or page errors, and functional Work and gallery navigation. The production build, typecheck, lint, two integration tests, and all seven Chromium E2E tests passed. The route sweep now treats hydration console errors as failures. This fix is local.

## About page hierarchy and prototype routes

The development WP Engine GraphQL query returned no published pages for the About parent or four profile slugs. The 1.3.0 plugin adds an idempotent draft setup and resolves opted-in child Pages through their real WordPress ancestors. Isolated WordPress, ACF and WPGraphQL verified 16 assertions covering draft creation, parentage, idempotence, exact public paths, authenticated preview, sitemap discovery, and draft or password-protected ancestor access. PHP lint and the plugin ZIP integrity check passed.

The local Next.js build, lint, typecheck, and both Node integration tests passed. Manual HTTP checks confirmed URL-encoded profile names and uppercase slugs redirect to the known canonical route, a canonical profile returns 200, and unknown profiles return 404. No changes were made to WP Engine or the Vercel Preview.

Compared the five direct About routes with their legacy prototype About slide states in Chromium at 1440 and 390 CSS pixels. Seven of ten captures matched at the 20/255 comparison threshold. Remaining differences were confined to image rasterization or crops with the same page geometry: About intro mobile 1.0879%, Chandra desktop 0.5265%, and Chandra mobile 2.0999% of pixels.
The final Chromium suite passed 9 of 9 tests, including the direct About routes, matching title and portrait, stage controls, legacy hash links, redirects, mobile layout, and unknown profile handling.

## WP Engine About drafts and Vercel Preview rollout

Rivington Headless 1.3.0 was installed on WP Engine. The About setup reported five missing drafts, then prepared the About parent and four child pages. The WordPress Pages list showed all five as drafts. Authenticated WPGraphQL returned the exact five nested or parent route paths plus the published Home ACF content.

All five signed previews rendered using the authenticated WordPress response in a loopback-only local production build. Chromium verified the correct title, active WordPress photo, noindex and no horizontal overflow for each page at 1440 and 390 CSS pixels. Earlier prototype comparisons in this report establish layout parity. The hosted Vercel Preview returned 200 for Home and 404 for each anonymous About draft request.

GitHub Preview commit f3cee5e981d1079743230d0789f7ea2076aeec90 built successfully on Vercel. No About pages were published and no production promotion or domain changes were made.

## Troy profile portrait-only adjustment

Chromium displayed both Troy's portrait and the Parlors & Power photograph in the supplied prototype at 1148 × 901. The requested update renders only the portrait on Troy's slide. The source prototype and existing WordPress fields remain available. At the same viewport, both the homepage About slide and the direct Troy URL rendered one decoded portrait; the adjacent Chandra profile retained two images. Production build, typecheck, lint, both integration tests, and all nine Chromium tests passed. No remote changes were made.

## About single-image slides

- Compared the supplied prototype with the requested layout. The overview has one image and the four prototype profiles each have a portrait alongside an interior photo. Next.js now renders only the primary image per About slide, with the existing focal position. WordPress field definitions and saved media were preserved.
- Passed typecheck, lint, production build, both local integration tests, and all nine Chromium Playwright tests. The About test verified media count, primary image and image loading on all five routes at 1148 x 901, and checked legacy homepage links at 390 x 844.
- Firefox and WebKit request-only checks passed. Their browser checks were blocked by missing Playwright executables. Verification used the local build.

## About profile image restoration

- Restored the prototype layout with a portrait and secondary interior image on each of the four profiles. The overview still uses one image.
- The production build, typecheck, lint, both local integration tests, and all nine Chromium Playwright tests passed. The About checks covered all five routes, the Chandra secondary image, and legacy homepage links.

## About Page copy and WordPress URLs

- Passed typecheck, lint, production build, both integration tests, and all nine Chromium tests.
- A mocked WordPress integration verified that Page text renders identically in Home and the dedicated profile, a published slug change reaches the site after revalidation, and the old slug redirects.
- Compared the five local slides to the supplied prototype at 1148 x 901 in Chromium. Heading text and font size, image files and counts, image panel bounds, and crop positioning matched. Browser tests also checked Back and Forward and the mobile homepage link.
- PHP runtime and live WordPress migration were not exercised. This change was not deployed.

## WP Engine 1.4.0 and Vercel Preview rollout

- WordPress confirmed the plugin update from 1.3.0 to 1.4.0. About preflight found five existing published Pages, and migration completed without changing their status. Verified 29 ACF text fields across the five editors and confirmed their paths through the live WordPress GraphQL response. All packaged PHP files passed PHP 8.4 syntax checks.
- GitHub preview/riv2-wordpress advanced to f51f6e37921f24a8351e231d3d4aac15fb6debb6. Vercel deployment dpl_2UpoHCF2JH5fSMe5DBFN6JyLFsyS reached READY as Preview. GitHub main and the existing Vercel production alias were unchanged.
- Authenticated HTTP checks returned 200 and noindex for Home, About, and all four profiles. All five profile routes selected the correct slide and used the same About presentation data as Home. All included the WordPress paths and original one-plus-four-pairs image layout. Browser navigation and prototype layout were tested locally before rollout.

## WordPress editor preview audit (2026-12-06)

- Passed `npm run typecheck`, `npm run lint`, `npm run build` and both Node integration tests. The mocked WordPress preview test covered an invalid signature, signed entry, draft output, noindex and exit.
- Nine Playwright Chromium tests passed using local Edge and demo content. The browser suite does not exercise the WordPress editor preview control.
- Live editor verification was blocked. This session could not connect to the WP Engine login or GraphQL endpoint. No WordPress content, settings or deployments were changed.
- Source review confirmed that the Page metabox opens Next.js Draft Mode using the saved Page record and its saved ACF fields. The native Preview control is unconnected and the resolver does not load editor autosaves. Portfolio uses Home preview with no per-project action. Standard Posts have no mapped Next.js route.

## Native WordPress Page preview implementation (2026-12-06)

- Passed `npm run typecheck`, `npm run lint`, `npm run build` and both Node integration tests. The revision fixture verified the signed handoff, rendering from the selected revision, private/no-store and noindex output, visitor isolation, rejection of altered revision IDs, and a 404 without a session cookie for an unavailable revision.
- All nine Playwright Chromium regression tests passed using local Edge. All WordPress PHP sources passed PHP 8.4 syntax checks, and the block editor script passed `node --check`.
- In disposable local WordPress 7.1.5 with ACF 6.8.12 and WPGraphQL 2.29.0, Chromium clicked the native Gutenberg Preview control against the production Next.js build. The private preview showed unsaved core title and body changes on a published standard Page, and unsaved ACF heading and image alt changes on a published Press Page. A fresh browser context saw the published versions. Both previews showed noindex and the exit control.
- The same local WordPress install passed native Classic Editor **Preview Changes** on published Press content. The edited ACF heading and image alt appeared in the signed preview, with noindex, while a fresh browser context saw the saved heading and alt.
- The final Gutenberg rerun also verified a second ACF preview with a different heading and the normal preview workflow for an existing unpublished draft. The draft returned 404 to a fresh browser context. Clicking **Exit draft preview** returned 303 and cleared access to the draft in the editor’s browser.

## WP Engine dev editor preview

- On WP Engine dev, Classic Editor **Preview Changes** for the published About Page opened the GitHub branch’s Vercel Preview. The preview rendered the unsaved WordPress title in the browser title and the unsaved ACF heading as the page heading. Preview output had noindex. After exiting, the frontend returned to the saved title and heading. The WordPress editor fields were restored without an Update.

## Live Vercel preview handoff (2026-12-06)

- GitHub main commit `0c3b91e` triggered the automatic Vercel production deployment `dpl_7FUCyTbJ7npA8jiJzFQD4AnRgCAZ`, which reached Ready. WP Engine dev’s frontend connection was then pointed at `https://rivingtonmarx.vercel.app`.
- Native **Preview Changes** rendered an unsaved WordPress title and unsaved ACF heading on the live About route. The preview had noindex. A separate HTTP request without the editor’s cookies returned 200 with the saved heading and no test markers. **Exit draft preview** restored the saved view in the editor browser. The test edits were restored in the editor without clicking Update.
- **Preview on frontend** from the About row in the Pages list opened the saved version on the live Vercel host in Draft Mode. Exiting cleared that test session.

## Live revalidation and restoration (2026-12-06)

- GitHub main commit `c78aff7` triggered the one-time production deployment to load the revalidation secret. The live endpoint returned 401 for an unsigned POST. The WordPress dev settings showed a saved revalidation secret and the live Vercel origin.
- Warmed the About route with its saved heading. Published a temporary trailing period in the About ACF heading and observed it on the live route 20.2 seconds after clicking Update. Removed the period, published the restoration, and observed the original heading 33.4 seconds after clicking Update. These are observation times, not measured delivery latencies.
- The live site used Vercel deployment `dpl_Gk9116BMNdUM2zhuU13eDUKpizbg` before the edit, after publication, and after restoration. [Vercel Request Logs](https://vercel.com/epidemic-developer/rivingtonmarx/logs?datasource=legacy-logs) identified both requests as coming from WP Engine dev WordPress.

| WordPress save | Time (Asia/Manila) | Request | HTTP result | Vercel request ID |
| --- | --- | --- | --- | --- |
| Publish test heading | 16:07:10.583 | `POST /api/revalidate` | 200 | `7vdn8-1796544430583-d48f7d395b08` |
| Restore original heading | 16:07:36.768 | `POST /api/revalidate` | 200 | `vs8nb-1796544456768-5cb8c9945c58` |

### Retest on production commit `6545af7`

The temporary period appeared on the live About heading 11.8 seconds after clicking Update. The original heading was visible again 32.2 seconds after clicking Update on the restoration. [Vercel Request Logs](https://vercel.com/epidemic-developer/rivingtonmarx/logs?datasource=legacy-logs) identified both requests as WordPress-originated. Deployment `dpl_8u5NzbdjLuCX54wnbTxLSPmYcUyV` stayed active before and after both saves.

| WordPress save | Time (Asia/Manila) | Request | HTTP result | Vercel request ID |
| --- | --- | --- | --- | --- |
| Publish test heading | 16:15:59.027 | `POST /api/revalidate` | 200 | `fzqp4-1796544959027-211856e03a72` |
| Restore original heading | 16:16:24.904 | `POST /api/revalidate` | 200 | `lmlzv-1796544984904-e3c1dbcd8b14` |

## Work URLs and additional Portfolio projects

- Read-only WP Engine dev inspection confirmed ten published Portfolio records and that the installed Portfolio editor did not expose an Add New action. No live settings or records were changed.
- Local production build, typecheck, lint, both Node integration tests, and PHP 8.4 syntax checks passed. The integration fixture verified an eleventh project, an imported project rename with its original layout intact, an old-slug redirect, draft isolation, and backward compatibility with both earlier GraphQL schemas.
- A separate WordPress, ACF and WPGraphQL fixture passed 30 backend assertions, including draft slug persistence, signed preview authorization, password protection, exclusion of missing-image projects, route pagination and invalidation.
- The isolated WordPress editor and production Next.js build passed the full workflow. The editor created and previewed an eleventh project with a Media Library image and alt text. Anonymous access to the draft returned 404. Publication exposed all eleven projects and kept unrelated drafts private. Renaming the new and an imported project preserved their stories and returned 308 from the previous URLs. A test-only loopback relay forwarded the original WordPress webhook requests to Next.js, which returned HTTP 200 for publication and both renames.
- All 12 Chromium Playwright tests passed, covering Home, About, Work, browser history and the project gallery.
- Chromium opened `/work` and an existing project at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560, 3440 and 3840 CSS pixels. No page error or horizontal overflow was observed. The local Playwright Firefox and WebKit binaries were unavailable.
- Compared settled Work, index, selected deck, story and next-photo screenshots with the original desktop prototype at 1440 × 900 and the existing Next.js presentation at 1440 × 900 and 390 × 844. The project story and next photo matched the original desktop prototype pixel for pixel at the comparison threshold of 20/255 per channel. Differences against the prototype were 0.143% for the focused index, 1.612% for Work and 2.395% for the selected deck. These deck differences reflect the existing Next.js styling. Against the existing Next.js presentation, differences were at most 0.049% on desktop and 0.106% on mobile, with zero above-threshold pixels for the index, story and next photo at both sizes. Browser checks also confirmed the existing 0.3-second opacity and 0.9-second transform transitions during gallery advance.

### WP Engine dev and Vercel Preview

- GitHub branch `riv2.0.2.1-porfolio` built automatically as protected Vercel Preview. WP Engine dev accepted plugin 1.5.0, still listed the original ten published projects, and exposed **Add Portfolio project**.
- Created a temporary project using the WordPress editor, selected an existing Media Library image, entered alt text and saved a custom draft slug. The signed Vercel Preview rendered its story and image alongside the ten published projects and returned noindex. Changing the draft slug opened the same story at its new URL. The test draft stayed unpublished, was moved to Trash, and its URL returned 404 without the draft session.
- On hosted Preview, `/work` and `/work/the-pink-pony` returned 200. The original project opened at its canonical URL and its gallery advanced from image 01 to 02. After cleanup, the Work deck and story data matched the ten-project live baseline captured before the plugin update. The existing production frontend origin was preserved in WordPress.

### Live Portfolio release

- GitHub `main` fast-forwarded to `10f1c07`. Vercel automatically built production deployment `dpl_ADJwJCtWfBNKznt8DVWh8i3xiQys` from GitHub. The live Work page and all ten original project paths returned HTTP 200. Work card and story data matched the captured pre-release baseline.
- The WordPress Portfolio list preview opened The Pink Pony in Draft Mode at its live project URL, with noindex. Native Page Preview also showed unsaved About title and ACF heading edits in the editor session, while an independent request saw saved content. Both sessions exited cleanly, and the Page editor fields were restored without publishing.
- Saving The Pink Pony without changing its existing field values produced a WordPress-originated `POST /api/revalidate` returning HTTP 200 on the same production deployment. Vercel Request Logs recorded request `6hz4f-1796547561916-ae6ff583dc03` at 16:59:21.916 Manila time. The deployment ID and the original Work content matched after the save.

## Work SEO and project selection URLs

- Production-mode integration tests verified that `/project` and `/project/<slug>` redirect to Work, preserving query parameters. The tests also covered fallback metadata without a Work Page, signed preview isolation, AIOSEO precedence, Work-only ACF title, description and sharing image, and metadata refresh through a signed webhook. The original project presentation payload stayed identical.
- In isolated WordPress and WPGraphQL, 15 assertions covered the native Work Page ID, empty body behavior, draft visibility, route ownership and unpublish invalidation. Another 12 assertions covered Work-only ACF fields, sanitized values, media metadata, signed native REST autosaves and public isolation. All 20 PHP files passed PHP 8.4 lint.
- A separate disposable WordPress test published an opted-in Work Page with AIOSEO 5.0.6.1. The webhook returned 200, Next.js rendered the configured title, description, social title and canonical, and all 11 fixture projects matched the Home payload.
- All 14 Chromium tests passed. They covered slug changes through the Work controls and Portfolio Index, same-URL deck and story history, direct story links, aliases and the existing About behavior. All 10 settled screenshot pairs across 1440 × 900 and 390 × 844 had zero differences above the 20/255 channel threshold against the accepted implementation. The 12-width Work and story sweep from 320 through 3840 CSS pixels found no horizontal overflow or browser page errors.
- The read-only WP Engine dev check confirmed ACF Pro was active and AIOSEO was absent. The changes and fixture editor tests were local.

### Hosted Work SEO Preview

- GitHub automatically built the Work changes as protected Vercel Preview. WP Engine dev accepted Rivington Marx Headless 1.5.1. All in One SEO 5.0.6.2 was active by the time of the hosted check.
- Created and opted in the native Work Page (ID 287, slug `work`), left its body empty, and saved the SEO title and description in both AIOSEO and Work SEO. The Page stayed in Draft. Signed Preview returned the configured title and description, a noindex directive, and the same ten Portfolio projects. A request without the draft session did not contain the draft description.
- On hosted Preview, advancing to Tailored In Stone updated the address while the gallery stayed closed. The story kept that address, Back restored the deck, and Forward reopened the story. `/project/the-pink-pony?source=qa` reached its canonical Work story with the query preserved. The public Preview deck, stories, and index data matched the existing live layout.

### Live Work release

- GitHub `main` fast-forwarded from `10f1c07` to `a7e0daf`. Vercel reported automatic production deployment `dpl_GmD5sBUmvC6Uq8upohjgbKNQsYEy` Ready for that exact commit.
- WordPress Page 287 already showed Published, Public, and included on the frontend when checked, so no second publication was needed. Live `/work` rendered the configured title and description in its search and Open Graph metadata, with canonical `https://rivingtonmarx.com/work`. The Vercel host emitted noindex and its robots.txt disallowed all crawling. The existing sitewide indexing policy was left in place.
- Live desktop smoke checks showed the prototype's split deck, project photograph and quote, and all ten original Portfolio Index entries. Next slide changed the URL to `/work/tailored-in-stone`, and opening the story kept the URL. The legacy Pink Pony URL opened the story on its Work URL with its query intact. Selecting Adventures in Moodsetting from the index set `/work/adventures-in-moodsetting`. The desktop and mobile pixel comparisons above were run before release.

### Local Work and About metadata navigation

- Typecheck, lint, presentation script syntax check and the production build passed.
- Chromium verified that Work and About slide navigation, Back, Forward and refresh show the same title and single description as a direct request for the same route.
- The local WordPress integration fixture passed. It verified Portfolio summary metadata, AIOSEO values for a renamed profile, Work SEO updates through revalidation, and exclusion of a private project from the public metadata endpoint even with its preview cookie.

### Local Portfolio gallery repeater

- Typecheck, lint, production build, and all seven targeted Chromium Work and presentation metadata tests passed.
- The WordPress integration fixture passed with 12 saved rows for an imported and a new project. The original Work card and index preview data stayed identical. Direct project routes matched the deck's gallery data, and intentionally saving an empty gallery used the hero instead of the old gallery slots.
- The disposable WordPress site verified that The Pink Pony's legacy data prefills 16 rows without a write. After simulating a no-change repeater save, WordPress GraphQL and Next.js returned the identical ordered image URLs and alt text. The 390 × 844 screenshots were pixel-identical. At 1440 × 900, three pixels per frame out of 1,296,000 differed by more than 20/255 in any RGB channel. All were inside the photo.
- A second saved-row simulation verified add, reorder, remove, custom alt text, Media Library alt fallback and an intentionally empty gallery through WordPress, a signed revalidation request (HTTP 200) and Chromium. All 20 plugin PHP files passed lint under PHP 8.4.26.
- WP Engine dev had ACF Pro 6.8.12 active when checked. The local WordPress fixture uses ACF Lite. The native ACF Pro editor's add, reorder, and remove controls still need a save-and-preview smoke test on an ACF Pro environment.

### WP Engine dev gallery repeater and feature Preview

- WordPress accepted plugin 1.6.0, but its old form-completeness check still expected the hidden fixed fields. Plugin 1.6.1 checks the repeater that editors now submit. WP Engine dev accepted the update.
- In ACF Pro, created Portfolio draft 299, added three photos with individual alt overrides, saved, dragged the first photo below the second, removed it, then edited the last photo's alt text. Saved and reloaded. Two photos remained in the intended order, with both custom alt values. An authenticated WordPress GraphQL query returned the same two rows and exact alt text.
- GitHub automatically built feature commit `6883eee` as Vercel Preview `dpl_BG79srDMtMgNNs23EtFSJTMEmp6Y`. The hosted Preview showed all ten original projects. The Pink Pony story advanced from image 01/16 to 02/16. Opening the test draft URL without its signed session showed Page unavailable.
- The initial signed draft Preview returned HTTP 502 before the draft could render. A local production-mode Next.js request using WP Engine dev also returned 502.
- Vercel's environment inventory showed that the WordPress application username and password were scoped to older Preview branches. Added those server-only variables to the gallery Preview branch and pushed this record to trigger a GitHub build that includes the configuration.
- The rebuilt Preview served the signed draft with photos 14 then 13, the exact saved custom alt text for both, and noindex metadata. The gallery advanced from 01/02 to 02/02. Exiting Draft Mode made the draft route unavailable. The verified commit `f6aea47` was fast-forwarded into `main` and GitHub automatically built production deployment `dpl_8tn6tcv8Vtj5AvU9tjcQCUJYf2NN`. On the live site, The Pink Pony still showed 16 images, all ten original projects were present, and the unsigned draft remained unavailable.

### Live Portfolio publish and restoration

- Followed the native About editor's Preview Changes destination. It opened the live Next.js About page in Draft Mode, with noindex metadata and the Exit draft preview control. The browser did not expose the popup for separately verifying the unsaved-edit path. No About changes were published.
- On Midcentury Globetrotter, swapped images 01 and 02, changed image 02's placement alt text, and clicked Update in WordPress. About nine seconds after the click, all four live image URLs and alt values exactly matched the intended test state. Restored the original order and alt text in WordPress. About eight seconds after the restoration click, all four live pairs exactly matched the original baseline.
- Vercel's latest production deployment was `dpl_8tn6tcv8Vtj5AvU9tjcQCUJYf2NN` both before and after the test. Neither publish triggered a rebuild.

[Vercel Request Logs](https://vercel.com/epidemic-developer/rivingtonmarx/logs?datasource=legacy-logs) recorded both saves as `POST /api/revalidate` from WP Engine dev WordPress on December 6, 2026. Both returned HTTP 200 on the same production deployment.

| WordPress save | Time (Asia/Manila) | HTTP result | Vercel request ID |
| --- | --- | --- | --- |
| Publish the temporary image order and alt text | 18:49:33.721 | 200 | `2g7nq-1796554173721-f9718eaa2547` |
| Restore the original image order and alt text | 18:49:50.976 | 200 | `6gfvf-1796554190976-9e88a18d25e3` |

### Local ACF label cleanup

- Production build, typecheck, lint, the WordPress integration suite and all 16 Chromium browser tests passed. The cleanup changes admin field rendering and form validation. The registered field keys and Next.js templates are preserved.
- Desktop and mobile Chromium captures compared the existing prototype implementation with the cleanup applied to the same local WordPress data. The Nile Nocturne matched pixel-for-pixel at 1440 × 900 and 390 × 844. Home Approach matched at 390 × 844. At 1440 × 900, only two of 1,296,000 pixels differed by more than 20/255 in a color channel. The frontend received the same saved label values and displayed the same headings.
- In the disposable WordPress editor, all nine fields were absent from the editor and submitted forms. Native ACF validation and saves passed on Home and The Nile Nocturne. Unrelated visible ACF edits persisted, and GraphQL returned all nine original test values after the saves.

### Hosted ACF label cleanup

- GitHub feature commit `aac3f4b` triggered Vercel Preview `dpl_8L3k9NggRYwNLLCks22ba1uPbZFV`, which reached Ready. WP Engine dev accepted plugin 1.6.2. All nine fields were present before the update and absent afterward in the corresponding editors. A direct WP Engine GraphQL query confirmed all nine original values exactly.
- On hosted Preview, the settled Home Approach heading, image and measured layout matched production. The Nile Nocturne's story, gallery layout, 16 ordered photos and alt text matched production, and the Preview contained all ten Portfolio projects. No WordPress content was saved while performing these checks.

### Live ACF cleanup verification

GitHub automatically built production deployment `dpl_Cxc2JQfSDdMtyieU7hqEVfr8MDLV` from `main` commit `aac3f4b` on December 6, 2026. After it reached Ready, the WP Engine dev editors still hid all nine fields on plugin 1.6.2. A direct WordPress GraphQL check returned each original value under its existing key. No WordPress content was edited during verification.

| WordPress record | Field key | Preserved value |
| --- | --- | --- |
| Home (ID 198) | `field_213` | Approach / Discover |
| Home (ID 198) | `field_222` | Approach / Design |
| Home (ID 198) | `field_231` | Approach / Collect |
| Home (ID 198) | `field_240` | Approach / Deliver |
| Home (ID 198) | `field_249` | Studio / Denver |
| Home (ID 198) | `field_258` | Studio / Integrated practice |
| Home (ID 198) | `field_262` | Contact / New enquiries |
| The Nile Nocturne | `field_513` | 01 / Design concept |
| The Nile Nocturne | `field_517` | 03 / Project details |

The live Home Approach heading, image, alt text and settled layout matched the Preview checked against the prototype implementation. The live Nile Nocturne story matched the verified Preview and retained all 16 photos in order with their alt text. The gallery advanced from image 01 to 02, and the live Portfolio still contained all ten projects.

### Hosted Quote Typeform verification

- GitHub feature commit `a7c30fd` triggered Vercel Preview `dpl_CjGhZUdK4fPPkjwvsmpq7dcjsmav`, which reached Ready.
- WP Engine dev accepted plugin 1.7.1. On the Get a Quote page, the Typeform embed code field saved and reopened with an explicit HTTPS script URL and the original form ID. The 34 legacy form fields were absent from the editor.
- The hosted `/quote` rendered the Typeform Full Name field at 1440, 768, 390, and 320 CSS pixels without page-level horizontal overflow. The form sat beside the intro at desktop width and below it at the narrower widths. The intro and contact section remained present. No form response was submitted.

### Home Contact details

- Production build, typecheck, lint, and PHP syntax checks passed. The local WordPress transport integration verified that edited appointment hours from the Home GraphQL response reach the frontend after revalidation.
- Chromium verified the phone, email and map destinations, the appointment hours and the existing Quote CTA on direct `/#contact` visits. The full contact list fit without horizontal overflow from 320 to 3840 CSS pixels. The hours remained reachable on a 1024 × 600 viewport.
- Firefox and WebKit browser executables were unavailable. A WordPress admin save was not tested because the disposable database was offline. No hosted changes were made for Home Contact.

### Hosted Home Contact verification

- GitHub feature commit `ab732e6` triggered Vercel Preview `dpl_A6ZMBy3Cs3Sbze9rMnp2bcM62nGo`, which reached Ready.
- WP Engine dev accepted plugin 1.7.2. The Home editor saved a temporary punctuation change to the appointment heading. A second save restored the original heading, and all eight Contact values matched on reopening.
- The hosted Contact slide displayed all four rows and the correct phone, email and map links at 1041 × 909, 1440 × 900, 1024 × 600, 390 × 844 and 320 × 720, with no horizontal overflow. Desktop rail and stage dimensions matched the live reference. The mobile rail grew to accommodate the hours while the image stage retained its size. The photo, heading and Quote CTA matched the live reference.

### Live Home Contact and Quote verification

- GitHub `main` fast-forwarded to `ab732e6`. Vercel automatically built production deployment `dpl_4MiSxzhAv7Li1Bm1Pe8UiezjZJ7b` from that commit and reported Ready.
- The public `/#contact` matched the verified Preview at 1041 × 909, 1440 × 900, 1024 × 600, 390 × 844 and 320 × 720. All four rows, the correct contact destinations, the hero photo and the Quote CTA were present, with no horizontal overflow.
- The Contact CTA opened public `/quote`. The configured Typeform rendered inline, and its first question was visible and enabled at 1440 and 390 CSS pixels without horizontal overflow. No response was submitted.

### Local studio map verification

- Production build, typecheck, lint, and PHP syntax checks passed. The WordPress transport integration passed with a changed Google Maps URL, grayscale disabled, and rejection of a lookalike host.
- All 18 Chromium tests passed. After refining desktop rail spacing, the Contact test passed again across all 12 configured widths, including the short 1024 × 600 desktop case. The real Google Maps frame loaded in the local browser at 1041 and 390 pixels, with grayscale applied and no horizontal overflow.
- WordPress editor fields are configured in the plugin. A hosted editor save and deployment were outside this local verification.
