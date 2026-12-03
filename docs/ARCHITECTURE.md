# Architecture

Next.js renders requests in the App Router. Pages, route listings and redirects come through WPGraphQL. The plugin owns the GraphQL contract. Regular requests read published content. Draft Mode requires a signed editor URL and a WordPress application-password user that can read the requested draft.

1. The application resolves the public path and reads the WordPress page and editable slot values.
2. A fixed presentation template maps those values onto the approved layout. Editable text, media attributes and URLs are escaped independently of the site's HTML structure. Editorial content passes through a tag, attribute and URL allowlist.
3. The page generates metadata from AIOSEO's structured REST fields. When appropriate, it outputs separately sanitized and serialized JSON-LD.
4. Small document-scoped scripts handle the prototype's decks, dialogs, sticky service galleries, review reel, and quote form. Hard document navigation releases event handlers, intervals and animation state with the page.
5. WordPress queues a signed webhook after content and metadata changes. The Next.js handler validates the signature and immediately expires the shared content tag. Reads have a timed fallback when delivery fails.

The local demo imports the same data used to seed the CMS. On configured WordPress routes, upstream failures propagate to the error boundary. WordPress can add opted-in standard pages through a generic article template. The approved horizontal portfolio presentation and service chapter structure stay fixed.

When activated, the quote API validates payload size, origin, and field values, applies an instance-level limit, and calls Resend with an idempotency key. The recipient and sender come from server settings. The application does not persist inquiry payloads locally.

## Work as Portfolio posts

The project metadata and visual variants are defined by `portfolio-seed.json`, generated from the prototype alongside the page seed. The optional `portfolio` field on the home response returns ordered projects with stable template slugs and normalized field values. Next.js assembles the existing client-side data structure from those records. Signed Home preview may include authorized draft projects. Public Home reads only published projects after explicit cutover. A null or older schema response uses the legacy Home values during rollout. An empty migrated array represents a Portfolio with no visible projects.

Published Portfolio saves, unpublishing, deletions, and field edits invalidate the shared homepage content cache. No independent project URLs are introduced. The Work section, project overlays and Portfolio Index keep their existing entry points.
