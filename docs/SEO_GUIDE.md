# Search metadata and indexing

AIOSEO is the editor interface for search and social metadata. On the frontend, `src/lib/wordpress/seo.ts` requests the native WordPress Page endpoint's `aioseo_head_json` and `aioseo_head` using the GraphQL database ID. It maps title, description, canonical, robots, Open Graph and Twitter fields to Next Metadata. It parses the HTML representation as data for compatibility across AIOSEO builds. JSON-LD is extracted, rewritten for the frontend where appropriate, and safely serialized before use. The integration does not inject the raw head HTML. [AIOSEO REST API documentation](https://aioseo.com/docs/fetching-updating-aioseo-data-via-the-wordpress-rest-api/)

Use `SITE_ORIGIN` for the public canonical origin, `WORDPRESS_REST_URL` for the backend REST base, and `SITE_INDEXABLE=true` only on the verified public frontend. The defaults generate noindex metadata, a crawler-blocking robots file, and an empty sitemap. Indexing requires WordPress mode and both API endpoints. Individual page robots settings still apply. If the configured AIOSEO endpoint is missing or fails, the page retains basic metadata and suppresses indexing. Preview metadata always suppresses indexing.

The normal AIOSEO backend page permalink is mapped to the matching frontend path. Canonicals to other pages must be valid frontend URLs or use the corresponding backend path that maps to that frontend route. External canonical URLs are replaced with the current frontend path. WordPress media URLs may continue pointing to the WordPress media origin. Server-side GraphQL provides legacy slug redirects, and route code emits permanent redirects after a published page changes slug.

The Next sitemap pulls the published GraphQL route inventory and filters out noindex pages and duplicate canonicals. The sitemap exposes frontend URLs and WordPress modification dates. Breadcrumb schema can flow from AIOSEO JSON-LD where configured. The prototype has no blog archives or paginated public listing pages.

Coordinate backend crawl controls with launch settings. AIOSEO can include the WordPress installation's sitewide crawl discouragement in its robots output, which the frontend preserves. If the WordPress UI should stay out of search while the Next site is indexable, enforce the backend restriction at the backend host or its public HTML boundary and verify the Page REST responses carry the intended editorial robots settings.

## Staging verification

1. Verify the installed AIOSEO version and test the Page REST endpoint with both documented head fields. Record the observed payload shape.
2. Set a distinct title, description, and social image on a disposable staging page and verify the resulting HTTP HTML and social metadata after publishing.
3. Check the canonical host at both the current slug and the redirect from a previous slug.
4. Check structured data, then toggle the page noindex setting and verify robots metadata and sitemap exclusion.
5. Confirm every sitemap URL returns a public 200, and preview and staging metadata suppress indexing. Check internal links and map all legacy URLs before any domain cutover.

In the earlier riv1 checkout, an isolated WordPress run with AIOSEO 5.0.6.1 verified real Page REST payloads, frontend canonicals, titles, and serialized JSON-LD for all ten imported routes. A disposable published Page confirmed a title update after WordPress invalidation. The WordPress REST projection includes `id` and `type` because AIOSEO uses both to establish the Page's query context. The deployment-specific URLs and settings need the staging checks above.

