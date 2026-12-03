# Developer guide

Run the site with the seeded data before connecting a WordPress target. Keep production CSS and scripts in `public/presentation`. Public assets originate in `assets/` and are copied at startup and build. Use the documented page hooks when adding a behavior. A full document navigation is intentional because the scripts use page-scoped listeners and intervals.

Edit presentation markup and its slot definitions together. `node scripts/extract-prototype.mjs` is the conversion tool for the original handoff. It rebuilds the markup and initial slot inventory from the preserved inputs. Avoid re-running it over manually maintained template migrations without reviewing the diff. ACF field keys and source identifiers are persisted data. Add new keys explicitly and provide an import migration when needed.

Editorial content can use paragraphs, lists, links, quotations, emphasis and H2–H6. A page gets its primary H1 from the layout. To support a new HTML attribute or class, explain the layout dependency and extend the exact allowlist in `rich-text.ts`.

Check the local production build, browser behavior, and relevant integration scenario before release. Record any accepted visual change in the QA report.
