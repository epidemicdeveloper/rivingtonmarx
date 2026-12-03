# IMPLEMENTATION_PLAN.md — Reusable phased workflow

Lead agent: adapt this plan to the actual brief and repository. Track each item as Not started / In progress / Passed / Blocked / N/A, with owner, evidence and dependencies. Do not mark a phase passed without evidence. Keep original prototype intact.

| Phase | Work and deliverables | Exit gate |
|---|---|---|
| 0 Discovery | Inventory repository, access, versions, licenses, routes, assets, functionality, skills and risks; inspect current Git state. | Scope and blockers recorded; major decisions approved. |
| 1 Prototype baseline | Capture screenshots, interaction states, scroll/motion recordings, design tokens and responsive behavior. | Reference baseline identified and preserved. |
| 2 Architecture | Map routes, components, ACF fields, CPTs, GraphQL schema, AIOSEO integration, caching, preview and migration. | Actual schema/API capabilities verified where access permits; architecture documented. |
| 3 Frontend | Preserve existing Next.js UI or convert HTML using static fixtures; reproduce layout, motion, functions and responsive adaptations. | Visual and behavioral checks pass before CMS integration. |
| 4 CMS integration | Version-controlled ACF config, approved content model, typed queries, normalized data, rich text and heading validation. | CMS-backed output matches fixture-based UI. |
| 5 Production integration | Secure webhooks, dependency-aware revalidation, previews, SEO, URLs/media, forms and tracking. | Real staging edits update public content and metadata; security checks pass. |
| 6 QA | Production-mode build, typecheck, lint, integration/e2e, visual regression, responsive, motion, accessibility, security, SEO and performance. | Applicable acceptance criteria passed or explicitly approved exceptions. |
| 7 Staging | Authorized staging deployment, editor walkthrough, live update tests, issue remediation, documentation. | Stakeholder review and explicit production approval. |
| 8 Launch | Backup, deployment, redirects/DNS if applicable, smoke tests, monitoring and rollback readiness. | Launch verified or rollback executed if necessary. |

## Progress log
| Date | Phase/task | Owner | Status | Evidence / blocker |
|---|---|---|---|---|
| — | Initial discovery | Lead | Not started | — |

## Checkpoints
Preserve reference revision and maintain checkpoints before CMS integration, before staging and before production. Commit/push only with authorization. For each phase record files changed, tests run, decisions, blockers and next steps. Parallelize independent analysis/QA; coordinate shared implementation files.

### riv2 implementation checkpoint

| Date | Phase/task | Owner | Status | Evidence / blocker |
| --- | --- | --- | --- | --- |
| 2026-12-03 | Discovery and baseline | Lead and QA | Passed | Byte-identical predecessor verified. Fresh desktop and responsive evidence captured from `prototypes/`. |
| 2026-12-03 | Local Next.js and WordPress integration | Lead and CMS engineer | Passed locally | Ten template routes, stable ACF field model, revalidation, previews and SEO. Production build, lint, typecheck and local integration suite passed. |
| 2026-12-03 | Live backend and release | Lead | Blocked | WP Engine API probes timed out. Backend activation, content approval and deployment remain gated. |
