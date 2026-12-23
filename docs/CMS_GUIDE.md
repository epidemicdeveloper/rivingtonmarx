# CMS editor guide

Open **Pages** in WordPress and select the imported presentation record. Use the field labels and section names to find the heading, text, photo, alternative text, or link you want to update. Review a page with its desktop and mobile studio layouts before publishing.

- Use the designated primary title field for the page heading. Start editorial sections at H2 and use the next heading level for a subsection. Use bold or italic when you need emphasis inside a paragraph.
- Choose a WordPress Media Library image and write useful alternative text for meaningful photography. A decorative image may have empty alternative text.
- Use a public frontend path for a page on this site. Use the full HTTPS URL for an external publication or other site.
- Edit search title, description, sharing image, and indexing under **All in One SEO**. The preview in AIOSEO can use the WordPress hostname. The public frontend uses its configured canonical origin.
- Use WordPress’s **Preview → Preview in new tab** to review changes to an eligible Page, including its frontend ACF fields. On a published Page, Preview uses your autosave and leaves the public version intact. WordPress may save an existing unpublished draft before opening its preview. The **Rivington Marx frontend** panel offers **Preview on the frontend** for the last saved version. Choose **Exit draft preview** when done.
- Publish or schedule changes normally. The website refreshes when WordPress delivers the signed update notification. The troubleshooting guide covers delays and failed notifications.

From **Pages**, use **View** to open the live Next.js version of a published Page. Use **Preview Changes** inside the editor to review unsaved edits.

## Change the Quote form

Open **Pages → Get a Quote → Project inquiry** and paste the Typeform share snippet into **Typeform embed code**. Use the snippet containing `data-tf-live`. Next.js reads the form ID and loads the official Typeform script. A blank field uses the default form. Edit the questions and publish those changes in Typeform.

## Add or update Portfolio projects

1. In WordPress, open **Portfolio → Add Portfolio project**. Enter a title and select a **Work hero photograph**. The Work card, Portfolio index and story reuse that image when their optional photos are blank.
2. Add a summary, project story, photo credits and any optional gallery images. Enter useful alternative text in the corresponding override fields when needed. Lower **Order** values appear first.
3. Set the **URL slug** for the project. Its public URL is `/work/<slug>`. Published slug changes redirect the previous URL to the current project.
4. Save the draft and open its frontend preview to review it. Publish the project when approved. On installations already using Portfolio for public Work, published projects appear automatically in the Home deck, `/work`, and the Portfolio index.

The original ten projects retain their own artwork, fields, and story layouts. New projects use the shared project fields and the same Work deck and story design.

## Edit SEO for the Work page

1. In **Pages**, open the existing top-level **Work** page or create it if none exists. Set its slug to `work` and enable **Include this page on the frontend**.
2. Leave the page body empty. The Work deck and stories come from Portfolio projects. Use the **Work SEO** panel to set the landing page’s search title, description, and sharing image. When All in One SEO is active, its values take precedence and its canonical and indexing settings also apply.
3. Save the draft and review its frontend preview. Publish when approved to make the Work Page metadata available on `/work`.

`/project` and `/project/<slug>` redirect to the canonical Work URLs. Selecting a Work card updates the address to its project slug. Opening the story keeps that URL and opening a shared project URL goes directly to the story.


## Manage the shared website navigation

1. After the updated frontend and plugin are available, an administrator opens **Tools → Website Navigation → Create Website Navigation** once. The starter menu copies the homepage labels and destinations where available. Existing menu records and the old per-page field values are preserved.
2. After setup, open **Appearance → Menus** and select **Website Navigation**. Update a **Navigation Label** to rename a link, or drag the item to reorder it. Next.js reads this same menu by its saved WordPress ID. Saving the menu triggers frontend revalidation.
3. To add a new page, create it under **Pages** as a top-level page, enable **Include this top-level page on the frontend**, then publish it when approved. In **Website Navigation**, select the published page and choose **Add to Menu**. Drag it one level to the right under a parent if it belongs in a dropdown. Save the menu. Add the page here only if you want it listed in navigation.
4. For a homepage section or an external URL, add a **Custom Link**. Use the approved frontend paths, such as `/#work`, for homepage sections. Leave the existing `rivington-portfolio` and `rivington-quote` classes on their items to retain the prototype’s separate action styles.

Every page with the full site header reads the same menu. The Quote form keeps its contextual back link and social links. Normal menu saves do not require a deployment. The signed cache webhook refreshes the menu when configured, with timed revalidation as the fallback.

## About page and team profiles

The dedicated routes are `/about`, `/about/troy-rivington`, `/about/chandra-marx`, `/about/annie-martin`, and `/about/eric-knuth`. The app’s canonical URLs omit a trailing slash. The original homepage About links still open the same slides.

After installing the matching plugin and frontend on staging, open **Tools > About Pages**. Use **Prepare About drafts** if any pages are missing, then **Move About text** to copy the current Home fields into the five Pages. This preserves existing page statuses and does not publish drafts. The migration leaves Home's saved values available for rollback.

Go to **Pages > About** or open one of its four profile Pages. Edit the heading, subtitle, and body paragraphs in the **frontend content** ACF panel for that Page. The same saved text drives the dedicated Page and Home's About slides. Photos and photo alt text are still in the corresponding About slide tabs on **Home**. Use the native Preview action to review the Page you are editing.

To change a profile URL, edit the Page's slug in WordPress and keep it under its existing parent. The frontend uses the published Page path when you change slides. WordPress Page items in Website Navigation also follow the slug. Publish the parent before the children when ready.
