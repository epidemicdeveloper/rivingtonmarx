# Rivington Marx WordPress plugin

Install this directory as `wp-content/plugins/rivington-headless`, including `content-seed.json`, `includes/` and `assets/`. Activate Advanced Custom Fields, WPGraphQL, AIOSEO, and Rivington Marx Headless. The plugin requires WordPress 6.6 or later and PHP 8.1 or later. Use supported, security-patched versions of the host and plugins. The seed uses standard ACF field types available in ACF Free.

## Import the approved prototype

Use a clean staging database or back up the target before importing. The repository's `assets` directory must be readable by WP-CLI. On WP Engine SSH Gateway, put temporary archives and the extracted source assets under `_wpeprivate` so they are outside web access.

```sh
wp plugin activate rivington-headless
wp rivington import --assets-dir=/absolute/path/to/assets --dry-run
wp rivington import --assets-dir=/absolute/path/to/assets
```

The importer uses native Pages, the Media Library, and ACF. It first checks for conflicting WordPress slugs and missing media. It creates new pages as drafts and keeps the original slug-derived frontend paths. If the dry run reports a collision, reconcile the existing site content before importing. An existing page is never automatically adopted or overwritten. An interrupted import resumes missing fields, and a completed import skips previously seeded pages. Confirm no import is running before using `wp option delete rivington_headless_import_lock` to clear an abandoned import lock.

Review the drafts and publish them from **Pages** when ready. To import and immediately publish new pages on a disposable test instance, pass `--publish` on the first write run. Completed drafts remain drafts until published by an editor. Set page SEO in the AIOSEO panel. Unconfigured pages use the WordPress title and seed excerpt as frontend fallbacks.

Set PHP `max_input_vars` to at least 2000 for the homepage editor. The homepage contains 611 ACF content fields and 200 image alternative-text overrides. WordPress and plugins submit additional inputs. The plugin rejects an incomplete ACF page submission to protect existing field values. Test homepage field saves after changes to the active plugins or PHP settings.

## Publishing, previews, and cache refresh

Place these server-only values in the hosting environment or `wp-config.php`. Bind `RIVINGTON_FRONTEND_URL` to the HTTPS origin that exposes the Next.js site. Keep the two secrets different, at least 32 characters, and shared only with the matching frontend environment.

| WordPress constant | Next.js value |
| --- | --- |
| `RIVINGTON_FRONTEND_URL` | Deployed HTTPS frontend origin |
| `RIVINGTON_REVALIDATION_SECRET` | `WORDPRESS_WEBHOOK_SECRET` |
| `RIVINGTON_PREVIEW_SECRET` | `WORDPRESS_PREVIEW_SECRET` |

The frontend also needs a WordPress Application Password for a dedicated account that can edit the Pages it previews. Configure it on the Next.js server only. Use the native WordPress **Preview** control to preview unsaved edits, including the managed ACF fields. The **Preview on the frontend** action in the **Rivington Marx frontend** box loads the saved Page. Both actions send a short-lived signed ticket. To preview a new standard Page, enable **Include this page on the frontend** and save the draft to register its route first. The plugin's Page query exposes opted-in standard Pages and imported layout Pages.

The plugin batches changes in the current WordPress request. At shutdown it sends one signed revalidation event after WordPress, ACF, and AIOSEO saves. The event can include the old and new page path after a slug change. Failed network, 429, and 5xx deliveries retry through WP-Cron. Configure a reliable WordPress cron runner so scheduled publication and retries do not depend on visits. The first transient retry is queued for 20 seconds, followed by 90 and 300 seconds after subsequent failures. Repeated failures log the event ID and status without logging request signatures or page content. The Next.js environment owns the cache fallback.

## API endpoints

- `rivingtonPage(path: String!, draftId: Int, revisionId: Int)` returns a single typed route. A draft ID requires a WordPress account with `edit_post` for that Page. The optional revision ID selects a matching Page autosave. Public queries return only published, non-password-protected Pages.
- `rivingtonRoutes(first: Int!, after: String)` lists published routes for the sitemap. Use the supplied opaque cursor for the next page.
- `rivingtonRedirect(path: String!)` resolves previous WordPress slug paths to the current live path. A currently published page at the old URL takes precedence.
- `/wp-json/wp/v2/pages/{id}` exposes the installed AIOSEO plugin's `aioseo_head`, `aioseo_head_json`, and `aioseo_meta_data` fields when available. Use editor permissions to update SEO fields. [AIOSEO REST API documentation](https://aioseo.com/docs/fetching-updating-aioseo-data-via-the-wordpress-rest-api/)

The versioned seed defines field types, labels, and groups. `includes/editor.php` registers the ACF groups, `includes/graphql.php` maps content and media to the frontend contract, `includes/webhooks.php` queues delivery, and `includes/import.php` supplies the WP-CLI command. The GraphQL fields use ACF data directly so their names remain stable when editor labels change.

## Move existing homepage Work into Portfolio

Install Rivington Marx Headless 1.1.0 with its `portfolio-seed.json` on the approved WordPress environment. Open **Portfolio → Migration → Check existing homepage and Portfolio records**. The preflight checks existing slugs, saved Work fields, and their Media Library attachments. Use **Prepare next draft** until the screen reports completion. Alternatively, use WP-CLI:

```sh
wp rivington migrate-portfolio --dry-run
wp rivington migrate-portfolio
```

The migration copies the saved Work fields and attachment IDs from the existing Home page. It can resume without overwriting fields already copied. It creates drafts and keeps the original Home values for rollback. Review with the signed Home preview. Order is the WordPress **Order** value, with lower numbers first.

After explicit publication approval, publish the reviewed Portfolio posts and select **Switch public Work to Portfolio** or run `wp rivington portfolio-cutover`. The switch validates that all ten records are published and unprotected. To restore the legacy Work source, run `wp option update rivington_portfolio_public 0` and confirm the frontend cache was invalidated. The original Home values and migrated records remain available.

The ten approved projects keep their original layouts. Editors can add more projects in **Portfolio → Add Portfolio project** using the shared fields. The public Work deck is at `/work`, and project URLs use the editable WordPress slug under `/work/`. See the [CMS editor guide](../docs/CMS_GUIDE.md#add-or-update-portfolio-projects) for the editor workflow.


## Website Navigation in 1.2.1

Deploy the matching Next.js update first, then install the 1.2.1 plugin package containing `navigation-seed.json`. Activate the starter menu using **Tools → Website Navigation → Create Website Navigation** or `wp rivington create-navigation`. Verify the menu before editing links. Theme location assignment is not needed because the plugin records the menu ID. The [CMS guide](../docs/CMS_GUIDE.md#manage-the-shared-website-navigation) covers routine changes.


## About page hierarchy

Version 1.3.0 supports opted-in WordPress child Pages and the prototype About routes. Use **Tools → About Pages** to check and prepare the About parent and four profile drafts. WP-CLI equivalents are `wp rivington prepare-about-pages --dry-run` and `wp rivington prepare-about-pages`. This preserves existing pages and stops on slug conflicts. Public child routes require an opted-in, published parent chain. The parent and children share Home's existing About ACF content.
