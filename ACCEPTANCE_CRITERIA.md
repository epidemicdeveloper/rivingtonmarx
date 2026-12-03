# ACCEPTANCE_CRITERIA.md — Release gates

Record each criterion as PASS / FAIL / BLOCKED / N/A with test evidence, environment, date and owner. N/A requires rationale. Release blockers cannot be silently waived; exceptions require approval. Test the production build and staging where applicable.

## Design and interaction
- [ ] Approved reference revision and screenshots preserved; every route compared using equivalent content/fonts/viewports.
- [ ] Layout, typography, spacing, colors, images/crops, navigation, forms and components match approved design; meaningful diffs resolved or approved.
- [ ] Scroll effects, sticky/pinned sections, transitions, hover/focus, motion timing/easing and route-change cleanup tested separately from screenshots.
- [ ] Responsive widths 320/375/390/430/768/1024/1280/1440/1920/2560/3440/3840 CSS px checked; representative heights and landscape; no unintended overflow, clipping, overlap or stretching.
- [ ] Mobile touch/menu and long/missing/variable content scenarios tested. Reduced motion works.

## CMS and integration
- [ ] Agreed editorial fields, navigation, global content and media editable without frontend code changes.
- [ ] ACF definitions reproducible; field instructions and validation verified.
- [ ] Rich text bold/italic/links/lists/headings render correctly and safely; exactly one H1 per normal content page; semantic hierarchy checked.
- [ ] Real GraphQL schema verified; named typed queries, pagination, error states and server-only credentials tested.
- [ ] Authenticated draft previews isolated from public cache/indexing; exit works, if in scope.
- [ ] Publish/update, ACF edits, SEO edits, navigation/global settings, related content, taxonomy/media, scheduled publish, slug change, trash/delete/unpublish tested on staging as applicable.
- [ ] Public content and SEO become observable within agreed freshness target without redeployment; record latency, first subsequent request and client navigation behavior.
- [ ] Dependency invalidation, webhook authentication, retries, duplicate events, upstream cache and fallback recovery verified.

## SEO and functionality
- [ ] AIOSEO title, description, canonical, robots, social and supported schema accurately rendered; no conflicts or duplicates.
- [ ] Public URL mapping, redirects, status codes, sitemap, robots, staging/CMS indexing policy and internal links validated.
- [ ] Structured data validated; no known unintended broken links/images.
- [ ] Forms, navigation, search, filters, tracking and other agreed features work end to end using safe fixtures.

## Engineering and release
- [ ] Production build, typecheck, lint, unit/integration/e2e tests pass as applicable.
- [ ] Chromium, Firefox and WebKit checks recorded; limitations disclosed.
- [ ] Keyboard, focus, contrast, labels, semantic landmarks, dialogs and screen reader checks recorded against WCAG 2.2 AA target.
- [ ] Performance assessed with lab evidence and field data where available; LCP <=2.5s, INP <=200ms, CLS <=0.1 field p75 targets; tradeoffs documented.
- [ ] Secrets excluded, safe HTML/JSON-LD, input validation, least privilege, dependency/security review and outage behavior verified.
- [ ] CODE_MAP, developer/CMS guides, architecture, cache/SEO, animation/design, test and deployment/rollback docs accurate.
- [ ] Staging approval, backups and production authorization recorded before launch.

## Evidence register
| Criterion | Status | Environment / date | Evidence | Exception / owner |
|---|---|---|---|---|
| — | Not tested | — | — | — |
