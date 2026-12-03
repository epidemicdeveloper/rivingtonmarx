# CMS editor guide

Open **Pages** in WordPress and select the imported presentation record. Use the field labels and section names to find the heading, text, photo, alternative text, or link you want to update. Review a page with its desktop and mobile studio layouts before publishing.

- Use the designated primary title field for the page heading. Start editorial sections at H2 and use the next heading level for a subsection. Use bold or italic when you need emphasis inside a paragraph.
- Choose a WordPress Media Library image and write useful alternative text for meaningful photography. A decorative image may have empty alternative text.
- Use a public frontend path for a page on this site. Use the full HTTPS URL for an external publication or other site.
- Edit search title, description, sharing image, and indexing under **All in One SEO**. The preview in AIOSEO can use the WordPress hostname. The public frontend uses its configured canonical origin.
- Use the frontend preview action from the WordPress editor when enabled. The preview uses unpublished content in that browser. Choose **Exit draft preview** when done.
- Publish or schedule changes normally. The website refreshes when WordPress delivers the signed update notification. The troubleshooting guide covers delays and failed notifications.

The fixed project deck and gallery counts come from the approved template. Editors can replace the content of the supplied entries. Adding a project slot or changing the layout requires a template update.


## Manage the shared website navigation

1. After the updated frontend and plugin are available, an administrator opens **Tools → Website Navigation → Create Website Navigation** once. The starter menu copies the homepage labels and destinations where available. Existing menu records and the old per-page field values are preserved.
2. Open **Tools → Website Navigation → Edit Website Navigation**. In WordPress’s menu editor, update a **Navigation Label** to rename a link, or drag the item to reorder it.
3. To add a new page, create it under **Pages** as a top-level page, enable **Include this top-level page on the frontend**, then publish it when approved. In **Website Navigation**, select the published page and choose **Add to Menu**. Drag it one level to the right under a parent if it belongs in a dropdown. Save the menu. Add the page here only if you want it listed in navigation.
4. For a homepage section or an external URL, add a **Custom Link**. Use the approved frontend paths, such as `/#work`, for homepage sections. Leave the existing `rivington-portfolio` and `rivington-quote` classes on their items to retain the prototype’s separate action styles.

Every page with the full site header reads the same menu. The Quote form keeps its contextual back link and social links. Normal menu saves do not require a deployment. The signed cache webhook refreshes the menu when configured, with timed revalidation as the fallback.

## About page and team profiles

The dedicated routes are `/about`, `/about/troy-rivington`, `/about/chandra-marx`, `/about/annie-martin`, and `/about/eric-knuth`. The app’s canonical URLs omit a trailing slash. The original homepage About links still open the same slides.

After the matching frontend and plugin are deployed, go to **Tools → About Pages**, check for existing records or conflicts, and choose **Prepare About drafts**. Review and publish the About parent before the profile pages when approved. The About pages own the URLs and SEO. Edit the visible team copy and portrait images in the **About** fields on **Home**. To list a profile in the menu, add its published Page to **Website Navigation** under About.
