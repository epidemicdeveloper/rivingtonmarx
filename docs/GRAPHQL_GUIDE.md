# WordPress data API

The frontend uses the WPGraphQL schema registered by the Rivington Headless plugin. Configure `WORDPRESS_GRAPHQL_URL` with the installation's GraphQL endpoint. Configure the separate `WORDPRESS_REST_URL` base for AIOSEO.

| Operation in `src/lib/wordpress/content.ts` | Purpose |
| --- | --- |
| `RivingtonPage` | Resolve a Page by frontend path. The reusable `RivingtonEditablePage` fragment returns its stable template key, WordPress ID, editor title and description, and layout-specific fields. |
| `RivingtonRoutes` | Return published paths and modification dates in cursor pages of up to 100. The sitemap uses these paths. |
| `RivingtonRedirect` | Resolve an obsolete published path to its current path. The route renderer checks this only when no published page resolves. |

Each editable field contains a key, string value, and optional image alt text and dimensions. The CMS plugin builds the fields from the ACF values against the versioned seed definitions. The frontend validates the response shape and applies field-specific rendering and sanitization. Frontend paths derive from the seeded layout's route prefix and the editable WordPress slug. The home route remains `/`.

Requests use named operations and variables. Published requests are anonymous. Previews include a WordPress application password in server-side HTTPS requests and use `draftId` only for the matching path. Native previews can also pass `revisionId` for the Page autosave authorized by the signed handoff. WordPress checks that the API user can edit the parent Page and that the revision belongs to that Page. Use a dedicated account with only the page-edit capabilities needed for preview.

The transport sets a five-second deadline per attempt. It retries a network failure or HTTP 408, 502, 503, or 504 once. A successful HTTP status with GraphQL errors fails the request, and malformed data is excluded from the content cache.

After activating the plugin on staging, open WPGraphiQL and confirm the three root fields and their types. Run `RivingtonPage` with a seeded path and `draftId` set to null, and request consecutive route pages to validate cursors. Run the draft operation anonymously and confirm it returns null before testing the signed editor preview.

In the earlier riv1 checkout, the schema was exercised on an isolated WordPress 7.1.5 install with WPGraphQL 2.29.0 and ACF 6.8.12. The production Next process rendered all ten imported routes and one additional standard Page from GraphQL. A public WPGraphQL request to the target returned a validation error because RootQuery does not expose rivingtonPage. Verify the integration plugin and published pages before testing live rendering.

Demo mode uses the versioned seed as its content source and does not contact WordPress. Live mode defaults to the supplied WP Engine host. Override the endpoint variables for a different installation or set SITE_CONTENT_MODE=demo for an intentional offline run. A WordPress deployment treats endpoint failures as service failures so an outage cannot surface an unrelated seed copy or a blank page.


