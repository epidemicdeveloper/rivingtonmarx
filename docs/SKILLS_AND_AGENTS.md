# Skills and agent responsibilities

- The bundled Sites workflow informed local repository setup and preview. The requested app uses Next.js and a separate WordPress backend. Publication requires explicit approval for the target and scope.
- Frontend UI Engineering from Motion Design 2.0.0 guided responsive and accessibility review. The supplied prototype and its compatible adaptation from the sibling checkout govern presentation.
- The project instructions identify `next-dev-loop`, `next-cache-components-adoption`, `next-cache-components-optimizer`, `next-partial-prefetching-adoption` and WordPress agent skills as candidates. The existing Playwright suites and production-build commands cover the local development loop. The existing request caching and revalidation contract carry forward, so changing cache architecture or enabling partial prefetching would add migration and verification work without addressing a known project need. WordPress administrative skill adoption depends on access to the target environment and verification of plugin and runtime versions.
- The lead owns architecture, shared interfaces, source porting, integration and final verification. The prototype auditor inventoried the ten routes and their interactions, checked local asset resolution, and verified the prototype and asset matches by hash. The [test report](TEST_REPORT.md) records verification in this checkout.
- The CMS engineer verified endpoint selection, offline mode and compatibility with the unchanged plugin sources. QA ran fresh prototype capture, browser tests, visual comparisons and automated accessibility checks.

## Portfolio migration responsibilities

The lead implemented the Next.js data adapter, generated Portfolio seed and rollout documentation. A WordPress engineer implemented the CPT, ACF groups, migration and GraphQL changes. A QA engineer exercised the production-mode frontend and checked that the migrated Work payload matches the original.

For the navigation work, the lead owned the seed generator and frontend renderers, a WordPress engineer owned the menu integration and ACF compatibility, and a QA engineer covered integration, browser interactions, and visual comparison.
