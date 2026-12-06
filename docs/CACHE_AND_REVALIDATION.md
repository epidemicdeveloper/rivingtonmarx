# Publishing and cache revalidation

Next caches validated published GraphQL results and AIOSEO documents in its Data Cache for 60 seconds with the shared `rivington-wordpress` tag. The site uses App Router data caching, with Cache Components disabled. Draft data bypasses the persistent cache. Data behind authentication on WordPress should bypass its proxy and page caches too.

Pages resolve at request time so they can check the Draft Mode cookie. The sitemap also resolves at request time using cached published data. Building the Next application does not require the WordPress endpoint to be online.

The site shares one tag because the home presentation, individual Pages, legacy redirects and sitemap can all depend on an editorial or media update. `POST /api/revalidate` expires the tag immediately. The first uncached data request after expiration retrieves fresh content. Changes to slugs invalidate cached results for both old and new paths through the same tag. The periodic fallback uses the framework's time-based revalidation, which can serve a stale response while fetching fresh data. The 60-second freshness target therefore depends on the webhook reaching Next and on upstream WordPress caching. [Next.js revalidateTag documentation](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)

Set `RIVINGTON_REVALIDATION_SECRET` on WordPress and the same value as `WORDPRESS_WEBHOOK_SECRET` on Next. Use a dedicated random secret of at least 32 bytes. Set `RIVINGTON_FRONTEND_URL` in WordPress and `SITE_ORIGIN` in Next to the same deployed frontend origin.

The sender posts an `application/json` event with a unique string `id`, string `type` and optional array of frontend `paths`. Set `X-Rivington-Timestamp` to Unix seconds and `X-Rivington-Signature` to the hexadecimal HMAC-SHA256 of the timestamp, one literal period, and the exact UTF-8 request bytes in that order.

The receiver allows five minutes of clock skew, accepts up to 8 KiB within five seconds, checks signatures in constant time, and suppresses repeated event IDs for the signature window within a warm process. It caps accepted events per warm process and returns `429` with `Retry-After` when the cap is reached. Deployments with multiple instances can accept a duplicate once per instance. Invalidation is idempotent, and the time window bounds the replay period. The route has no browser credential or URL-secret support.

For authorized manual revalidation, send a fresh signed event with a new UUID as `id` and `manual` as the event type. Server output from the route contains a status only. If publication remains delayed, verify WordPress saved the content, confirm queue delivery and both clocks, then query WordPress directly to distinguish stale upstream data from a Next cache issue. Record timestamps for both edited content and SEO metadata under a production-mode staging build, using disposable fixtures and an uncached client.

After `npm run build`, run `node --test tests/integration/wordpress.test.mjs` to exercise the production build against a disposable local HTTP fixture. It verifies that content and SEO become visible after signed invalidation and records the time to the first verified response. Deployment timing also depends on WordPress, WPGraphQL, and the hosting network.

In a separate local WordPress 7.1.5 test, the plugin's shutdown hook sent a signed event from a published content and AIOSEO edit, using a loopback transport mapping confined to the test command. The first frontend response showing both edits arrived 3.6 seconds after the edit command started. In the live setup, both the test publication and its restoration produced HTTP 200 in Vercel Request Logs and reached the same running deployment. See the [live revalidation test report](TEST_REPORT.md#live-revalidation-and-restoration-2026-12-06).

## Preview

Configure a different `RIVINGTON_PREVIEW_SECRET` on WordPress and set the same value as `WORDPRESS_PREVIEW_SECRET` on Next. Set `WORDPRESS_APP_USERNAME` and `WORDPRESS_APP_PASSWORD` for the dedicated preview account. Native WordPress Preview can sign an editor’s autosave revision for an eligible Page. The **Preview on the frontend** action in the Page panel signs the saved Page. The signed five-minute link opens Next.js Draft Mode, with a second signed cookie scoped to the requested path and, when present, the revision for 15 minutes. Preview reads and metadata bypass the public caches. Preview pages use `noindex, nofollow`. **Exit draft preview** deletes both cookies and returns to the homepage.

Treat the signed link as sensitive while it is valid. Keep its query string out of analytics and HTTP request logs. The response strips referral information from the signed URL before navigation.
