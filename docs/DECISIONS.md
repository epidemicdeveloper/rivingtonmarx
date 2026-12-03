# Decisions

- The approved HTML and artwork in `prototypes/` and `assets/` remain the design reference. The first port keeps their CSS and native animation timing to minimize visual and interaction drift.
- Next.js owns rendering, server routes, caching and metadata. The WordPress plugin owns the fixed editorial schema and published/draft access contract.
- AIOSEO uses its structured REST response. A custom SEO management system would create two editing interfaces for the same content.
- Shared tagged cache invalidation covers relationships between the home presentation, service pages, redirects and sitemap. The small dataset does not require a route dependency graph.
- Mobile layouts follow the responsive adaptation from the earlier conversion of the same prototype. Screenshot parity can be measured on desktop.
- The original project-inquiry workflow remains available until Resend is configured. A server delivery failure keeps the visitor's entered fields in the browser so they can retry.
- Existing desktop CSS is the styling source, so the build does not include a utility CSS framework. It adds no third-party animation runtime.

