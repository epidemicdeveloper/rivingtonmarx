# Study 10 prototype audit

The design reference for this checkout is the supplied `prototypes/` directory and its sibling `assets/` directory. The prototype is a static site with ten HTML files, one shared service stylesheet and one shared service script. The homepage, press, quote and reviews also contain inline styles or scripts. A SHA-256 comparison matched all 12 prototype files against the corresponding files in the sibling `riv1/study-10/` baseline and all 403 asset files against `riv1/assets/`. This match supports reusing the established responsive styles, content field keys and interaction code from the earlier implementation. Production files are generated from or maintained outside the original prototype and asset directories.

## Pages and content

| Reference | Visible layout and functionality | Editable content to migrate |
| --- | --- | --- |
| `index.html` | Fullscreen two-photo entry with wordmark, menu dialog, portfolio index, quote link and progress ticks | Lead heading, intro and destination labels, approved photo pairs and image descriptions |
| `index.html#intro`, `#about`, `#studio`, `#approach` | Synchronized copy and media rail, team profiles, studio photos and expandable approach cards | Studio and company copy, team profile details and portraits, principles and supporting media |
| `index.html#work`, `#portfolio` | Ten project covers, preview on pointer hover or keyboard focus, project story and vertical gallery | Project titles, display order, facts, stories, chapter text, accents, cover images, gallery media and alt text |
| `index.html#services` | Service overview and six service summaries, each with its link to a detail page | Overview and editorial copy, service summary, image, alt text and detail relationship |
| `index.html#contact` | Contact panel with location, phone, email, social profiles and quote link | Global contact, hours, location and social data |
| `interior-design.html` | Sticky image rail linked to nine scrollable chapters | Page title, chapter headings, rich text, links and paired images |
| `kitchen-design.html` | Eleven chapters on kitchen remodeling and design | Same service detail fields |
| `bathroom-design.html` | Nine bathroom design chapters | Same service detail fields |
| `home-remodeling.html` | Ten remodeling chapters | Same service detail fields |
| `design-build.html` | Ten design-build chapters | Same service detail fields |
| `architectural-design.html` | Twelve interior architecture chapters | Same service detail fields |
| `press.html` | Eight linked editorial cards and two Houzz award images | Publication, headline, cover, external link, display order and awards |
| `reviews.html` | Nine reel slides combining testimonials, portraits and a photo-led call to action | Attributed review text, slide grouping, media and CTA |
| `quote.html` | Two-column form landing page with studio information below | Form introduction, field labels, option choices, destination and contact content |

`#point` routes to About. The original also accepts numbered intro/about states, named service states such as `#services-kitchen-design`, and ordinal service states. Some body links point to the existing public site, including `/services/denver-interior-design-firm/`, `/services/interior-architectural-design/`, `/projects/`, `/contact/` and `/what-is-architectural-interior-design/`. Confirm destinations and redirects against the existing site inventory before production cutover.

## Visual system and assets

The homepage defines paper `#ece9df`, deep paper `#e3ded1`, ink `#191a17`, stage `#141512`, cream `#f2efe6`, muted `#77766e` and accent `#a64635`. The copy rail uses `clamp(355px, 31vw, 560px)` and the headline uses `clamp(48px, 4.8vw, 78px)`. The study uses mixed palettes where individual slides supply their accent and rail treatments. Study 10 uses Palatino, Palatino Linotype, Book Antiqua and Georgia for serif fallback. Its main sans stack is Avenir Next, Avenir, Helvetica Neue and Arial. Operating-system font availability influences screenshot comparability.

The 403 asset files total 144,315,869 bytes. They comprise 392 JPEGs, seven PNGs, two WebP files, one local WOFF2 social icon font and its license text. The asset scan found no missing literal local asset references in the ten pages. The desktop composition uses client photography, crop-specific positioning, paired photos, original logos and tightly controlled typography. Keep the supplied image focal positions and ordering with each slide and story rather than deriving them from filenames.

## Motion and interaction

| Interaction | Source | Baseline behavior |
| --- | --- | --- |
| Hero photos and progress | `index.html` `.home-view`, `homePhotos` and `.home-progress` | Initial 1.6s image entrance. The 4s cycle crossfades the two decoded photos for 2.4s with `ease-in-out`. The cycle waits while the entry is covered or the tab is hidden. Reduced motion holds the original photos. |
| Leave home and return | `index.html` `.study-home`, `enterSite` and `returnHome` | Entry cover moves left over 950ms with `cubic-bezier(.22,.77,.24,1)`. The entry and study use `inert` to gate focus while hidden. |
| Study carousel | `index.html` `goTo`, `.media-track`, `.copy-track` and stage pointer handlers | Arrows, qualifying wheel gestures and horizontal drags beyond 70px change the slide. Media translates for 950ms and copy for 900ms. Section changes blur and fade the outgoing stage before a 360ms swap. Article wheel handling preserves room to read before advancing. |
| Portfolio index | `index.html` `renderIndex` and `showIndexPreview` | Overlay opens with a 450ms fade. Hover or focus on an item changes the preview after 190ms. Click selects that project in the study. Escape closes the index. |
| Project dialog | `index.html` `openProject`, `updateGallery` and `stepGalleryOnWheel` | The overlay fades over 450ms and translates over 650ms. Gallery buttons, wheel and Up/Down translate the photo rail by one slide over 900ms. The story scrolls in its own focusable region. |
| Design principles | `index.html` `.principle-card__toggle` and `.principle-card__reveal` | A button expands its panel in 460ms and rotates/fades the icon over 380ms. Reduced motion removes these transitions. |
| Service detail imagery | `service-detail.js` `syncPhoto`, `service-detail.css` `.detail-gallery__track` | A sticky gallery moves vertically as each chapter title crosses the header threshold. `requestAnimationFrame` batches scroll and resize work. The 720ms transition is removed in reduced motion. |
| Reviews reel | `reviews.html` `.review-reel` and `goTo` | CSS scroll snap supports horizontal travel. Buttons and keyboard trigger smooth scroll, with instant travel in reduced motion. Desktop vertical wheel input steps the reel with a 530ms cooldown. |
| Quote form | `quote.html` `validateGroup` and submit handler | Native fields and two checkbox groups require selections. A valid submission builds an email draft through `mailto:`. The prototype has no server receiver and the live-form link points to the existing public site. |

## Responsive and accessibility findings

- The home, press and six service detail pages replace their content with an intentional desktop-study notice at 979px and below. The last approved desktop breakpoint is 980px. Production needs an accessible small-screen composition using the same content, visual hierarchy and interactions. The notice serves as evidence of the original state.
- Reviews and quote already implement narrow layouts. At 320px the review `.nav-list` ends at x=345, creating 25px of page overflow. The service submenu must remain reachable after any wrap or mobile navigation change.
- Use native modal semantics for the project viewer and index, or provide equivalent inert background, focus containment, Escape handling and focus return. The source project viewer has `aria-modal` but keeps the study active, and the index is a visually modal `aside`.
- Provide a persistent pause control for the auto-rotating hero. The prototype prevents rotation in reduced motion, but exposes no pause control while the page stays active.
- Preserve one accessible page heading and an ordered section hierarchy. The source repeats H1 markup for the notice and display content and generates additional H1 elements for slides.
- Preserve a navigable content hierarchy before the homepage script loads. The prototype sets the visual study `inert` initially and generates much of its text and media after script execution.
- Keep gallery advance and portfolio selection reachable by keyboard and touch. Source hover behavior already has a focus counterpart for portfolio previews. Touch devices need an explicit and visible path to gallery controls.
- Prototype quote delivery requires a configured endpoint and a staging recipient to verify a complete production submission. Baseline validation never dispatched an inquiry.

## Baseline evidence

The capture runs the original `prototypes/` files in Chromium with a one-pixel device scale factor. It waits for document fonts and decodes the page images before each screenshot. Stable screenshots use reduced motion to freeze the hero's initial state. The crossfade screenshot uses normal motion. The script saves reference screenshots for the pages and interaction states under [qa/prototype](../qa/prototype/) and records layout and interaction checks in `measurements.json` there. See the [test report](TEST_REPORT.md) for executed checks in this checkout.

Run `node qa/capture-prototype.mjs` from the project root with Playwright and Chromium installed. Set `QA_PLAYWRIGHT_MODULE` to use a standalone Playwright module and `QA_BROWSER_PATH` to use a specific Chromium executable. For pixel comparison, use the same browser build, system font setup, screenshot encoding, width, height, device scale factor, motion preference and UI state in the reference and Next.js captures.
