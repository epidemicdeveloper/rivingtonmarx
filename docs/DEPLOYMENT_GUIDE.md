# Deployment and rollback

## Preview environment

A frontend deployment target for this checkout has not been authorized. The requested CMS target is `rivingtonmadev.wpenginepowered.com`. Confirm deployment and WordPress write scope before making remote changes. Use Node 22 for builds. The build checks the Next.js route types and copies the approved artwork into public assets.

1. Verify access to the Preview project and the authorized WordPress installation. Back up WordPress before plugin or content changes.
2. Activate the WordPress integration plugin, Advanced Custom Fields, WPGraphQL and AIOSEO. Import and review the seeded drafts using [the WordPress setup instructions](../wordpress/README.md).
3. Configure the Vercel Preview environment using [.env.example](../.env.example). Use `SITE_CONTENT_MODE=wordpress`, the verified WPGraphQL and REST endpoints, and `SITE_INDEXABLE=false`. Set `SITE_ORIGIN` to the deployed origin used by readers and editors. Keep WordPress draft credentials server-only.
4. Link to the approved Vercel project and create a Preview deployment. Retain project deployment protection. If an authenticated webhook must reach a protected Preview, provision the appropriate automation bypass at the hosting layer and scope it to the staging integration. Keep all access secrets in the hosting settings and out of URLs and logs.
5. Configure the matching frontend origin and two independent signing secrets in the WordPress integration settings. Test representative publish and SEO changes, signed preview and exit, scheduled publication, slug changes, cache invalidation and recovery. Confirm the stage remains `noindex`.
6. Confirm that the HTML and SEO output from WordPress are valid and that media copy and replacement work. Re-run the browser and integration checks against Preview before a release review.

For the native Page preview update, deploy the compatible frontend before updating the WordPress plugin. On staging, open a published Page, edit a managed ACF field without clicking Update, and use native Preview. Confirm that the private preview shows the edit, a separate browser session sees the published version, and **Exit draft preview** returns to the public site.

## Quote email

To enable delivery, configure `SITE_QUOTE_DELIVERY=resend`, `RESEND_API_KEY`, `RESEND_QUOTE_FROM` and `RESEND_QUOTE_TO` as runtime settings. Set up the sender domain in Resend and use a key scoped to sending. Keep the destination fixed in configuration. Use an approved staging inbox, verify the provider's delivery record, and confirm the email arrived with the correct reply-to address. Set a shared edge rate limit for `/api/quote` on the chosen hosting plan. The in-process limiter only covers a single server instance. [Resend send endpoint](https://resend.com/docs/api-reference/emails/send-email)

## Production release

Inventory existing production URLs and reconcile redirects before domain cutover. Confirm TLS, canonical host, AIOSEO indexing controls, sitemap, cache delivery, webhook traffic and error logging. Update `SITE_ORIGIN` and set `SITE_INDEXABLE=true` only for the final public origin. Add the production domain or change its DNS only after explicit approval. Verify existing URLs, the contact destination and the published WordPress changes after cutover.

## Rollback

Roll the frontend back to the last verified production deployment through Vercel. Keep the previous deployment and its matching settings available through the release. Leave DNS in place if the rollback uses the same Vercel project. If an import is interrupted, resume missing asset and page work using the importer. If a plugin change must be rolled back, first disable the integration and restore the previous plugin release. Use a verified WordPress backup for database recovery only when necessary because restoring it also affects unrelated changes since the backup.

