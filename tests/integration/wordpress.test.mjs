import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";

const host = "127.0.0.1";
const buildAvailable = existsSync(".next/BUILD_ID");

async function listen(server) {
  server.listen(0, host);
  await once(server, "listening");
  return server.address().port;
}

function signature(secret, message) {
  return createHmac("sha256", secret).update(message).digest("hex");
}

function presentationData(html) {
  const json = html.match(/<script id="presentation-data" type="application\/json">([^<]*)<\/script>/)?.[1];
  assert.ok(json, "Home page exposes the prototype presentation data");
  return JSON.parse(json);
}

function fixtureServer(state) {
  return createServer(async (request, response) => {
    const send = (data, status = 200) => response.writeHead(status, {
      "content-type": "application/json",
    }).end(JSON.stringify(data));

    if (request.url === "/graphql" && request.method === "POST") {
      if (state.graphqlDown) {
        send({ error: "Fixture outage" }, 503);
        return;
      }
      let body = "";
      for await (const chunk of request) body += chunk;
      const { operationName, query, variables } = JSON.parse(body);
      if (operationName === "RivingtonAboutSlides") {
        if (state.aboutSlides === undefined) {
          send({ errors: [{ message: 'Cannot query field "rivingtonAboutSlides" on type "RootQuery".' }] });
          return;
        }
        send({ data: { rivingtonAboutSlides: state.aboutSlides } });
      } else if (operationName === "RivingtonNavigation") {
        if (state.oldNavigationSchema) {
          send({ errors: [{ message: 'Cannot query field "rivingtonNavigation" on type "RootQuery".' }] });
          return;
        }
        send({ data: { rivingtonNavigation: state.navigation ?? null } });
      } else if (operationName === "RivingtonPage") {
        if (variables.path === "/work" && state.workPage) {
          const authorized = variables.draftId === state.workPage.databaseId &&
            request.headers.authorization === `Basic ${Buffer.from(state.credentials).toString("base64")}`;
          const page = variables.draftId ? authorized ? state.workPage : null
            : state.workPublished ? state.workPage : null;
          send({ data: { rivingtonPage: page } });
          return;
        }
        if (state.projectDraft?.path === variables.path) {
          const authorized = variables.draftId === state.projectDraft.databaseId &&
            request.headers.authorization === `Basic ${Buffer.from(state.credentials).toString("base64")}`;
          send({ data: { rivingtonPage: authorized ? state.projectDraft : null } });
          return;
        }
        if (state.service && variables.path === state.service.path) {
          send({ data: { rivingtonPage: state.service } });
          return;
        }
        if (variables.path === "/" && state.home) {
          const requestsPortfolio = /\bportfolio\s*\{/.test(query);
          if (state.oldPortfolioSchema && requestsPortfolio) {
            send({
              errors: [{ message: 'Cannot query field "portfolio" on type "RivingtonPage".' }],
            });
            return;
          }
          if (state.oldPortfolioTemplateSchema && query.includes("templateSlug")) {
            send({ errors: [{ message: 'Cannot query field "templateSlug" on type "RivingtonPortfolioProject".' }] });
            return;
          }
          const { portfolio, ...home } = state.home;
          const draft = variables.draftId === home.databaseId &&
            request.headers.authorization === `Basic ${Buffer.from(state.credentials).toString("base64")}`;
          const page = variables.draftId && !draft ? null : requestsPortfolio
            ? { ...home, portfolio: draft ? state.previewPortfolio : portfolio }
            : home;
          send({ data: { rivingtonPage: page } });
          return;
        }
        const aboutSlide = state.aboutSlides?.find(slide => slide.path === variables.path);
        if (aboutSlide) {
          const page = {
            databaseId: 400 + aboutSlide.index,
            sourceKey: `about-${aboutSlide.index}`,
            path: aboutSlide.path,
            title: "About fixture page",
            description: "",
            fields: aboutSlide.fields,
          };
          send({ data: { rivingtonPage: page } });
          return;
        }
        const draft = variables.draftId === 321 &&
          request.headers.authorization === `Basic ${Buffer.from(state.credentials).toString("base64")}`;
        const revision = variables.revisionId === 654 && /revisionId: \$revisionId/.test(query);
        if (variables.revisionId !== undefined && (!draft || !revision)) {
          send({ data: { rivingtonPage: null } });
          return;
        }
        const authorized = draft || (!variables.draftId && state.published);
        const page = variables.path === state.path && authorized ? {
          databaseId: 321,
          sourceKey: "standard",
          path: state.path,
          title: state.title,
          description: "Staging fixture description",
          fields: [
            { key: "heading", value: revision ? "Unsaved ACF revision heading" : draft ? "Private draft heading" : state.content },
            { key: "body", value: revision ? "<p>Unsaved editor body</p>" : "<p><strong>Staging body</strong></p>" },
          ],
        } : null;
        send({ data: { rivingtonPage: page } });
      } else if (operationName === "RivingtonRoutes") {
        const nodes = state.published ? [{ path: state.path, modifiedAt: "2026-12-01T00:00:00Z" }] : [];
        send({ data: { rivingtonRoutes: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } });
      } else if (operationName === "RivingtonRedirect") {
        const redirect = variables.path === state.previousPath && state.published ? state.path
          : state.aboutRedirect?.from === variables.path ? state.aboutRedirect.to
          : state.workRedirect?.from === variables.path ? state.workRedirect.to : null;
        send({ data: { rivingtonRedirect: redirect } });
      } else {
        send({ errors: [{ message: "Unknown fixture operation" }] });
      }
      return;
    }

    if (request.url?.startsWith("/wp-json/wp/v2/pages/496?") && state.workPage) {
      if (state.workAioseoDisabled) {
        send({ link: state.backend + "/work/" });
        return;
      }
      send({
        link: state.backend + "/work/",
        aioseo_head_json: {
          title: state.workSeoTitle,
          description: "Editorial Work description",
          "og:title": "Work social title",
          canonical_url: state.backend + "/work/",
        },
      });
      return;
    }

    if (request.url?.startsWith("/wp-json/wp/v2/pages/401?")) {
      send({ aioseo_head_json: {
        title: "WordPress profile SEO title",
        description: "WordPress profile SEO description",
      } });
      return;
    }

    if (request.url?.startsWith("/wp-json/wp/v2/pages/321?")) {
      const schema = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        url: state.backend + "/backend-slug/",
        name: "</script><script>notExecutable()</script>",
      };
      send({
        link: state.backend + "/backend-slug/",
        aioseo_head_json: {
          title: state.title,
          canonical_url: state.backend + "/backend-slug/",
          "og:title": "AIOSEO social title",
          robots: state.robots,
          schema,
        },
        aioseo_head: `<title>${state.title}</title>
          <link rel="canonical" href="${state.backend}/backend-slug/">
          <meta name="description" content="AIOSEO fixture summary">
          <meta property="og:title" content="Older HTML representation">
          <meta name="robots" content="${state.robots}">
          <script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`,
      });
      return;
    }

    send({}, 404);
  });
}

test("production-mode WordPress content, Portfolio, navigation, metadata, preview and cache invalidation", {
  skip: !buildAvailable && "Run npm run build first.",
  timeout: 45_000,
}, async (context) => {
  const key = randomBytes(32).toString("hex");
  const previewKey = randomBytes(32).toString("hex");
  const state = {
    path: `/wordpress-fixture-${randomUUID()}`,
    previousPath: null,
    content: "Published before webhook",
    title: "SEO before webhook",
    robots: "index, follow",
    published: true,
    credentials: `fixture:${randomBytes(12).toString("hex")}`,
  };

  const wordpress = fixtureServer(state);
  const port = await listen(wordpress);
  state.backend = `http://${host}:${port}`;
  context.after(() => wordpress.close());

  const portProbe = createServer();
  const frontendPort = await listen(portProbe);
  await new Promise((resolve) => portProbe.close(resolve));
  const origin = `http://${host}:${frontendPort}`;
  const [username, password] = state.credentials.split(":");
  const next = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "-H", host, "-p", String(frontendPort),
  ], {
    env: {
      ...process.env,
      SITE_CONTENT_MODE: "wordpress",
      SITE_ORIGIN: origin,
      SITE_INDEXABLE: "true",
      WORDPRESS_GRAPHQL_URL: state.backend + "/graphql",
      WORDPRESS_REST_URL: state.backend + "/wp-json/",
      WORDPRESS_WEBHOOK_SECRET: key,
      WORDPRESS_PREVIEW_SECRET: previewKey,
      WORDPRESS_APP_USERNAME: username,
      WORDPRESS_APP_PASSWORD: password,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let output = "";
  next.stdout.on("data", (chunk) => { output += chunk; });
  next.stderr.on("data", (chunk) => { output += chunk; });
  context.after(() => { if (next.exitCode === null) next.kill(); });

  const frontend = (path, options) => fetch(origin + path, { redirect: "manual", ...options });
  const slideMetadata = (path, options) =>
    frontend("/api/presentation-metadata?" + new URLSearchParams({ path }), options);
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    ready = await frontend("/robots.txt").then((result) => result.ok, () => false);
    if (ready || next.exitCode !== null) break;
    await setTimeout(200);
  }
  assert.ok(ready, output);

  const initial = await frontend(state.path);
  assert.equal(initial.status, 200);
  const initialHtml = await initial.text();
  assert.match(initialHtml, /Published before webhook/);
  assert.match(initialHtml, /<title>SEO before webhook<\/title>/);
  assert.ok(initialHtml.includes(origin + state.path));
  assert.match(initialHtml, /AIOSEO social title/);
  assert.match(initialHtml, /application\/ld\+json/);
  assert.doesNotMatch(initialHtml, /<script>notExecutable\(\)<\/script>/);
  assert.ok((await (await frontend("/sitemap.xml")).text()).includes(origin + state.path));

  state.content = "Published after webhook";
  state.title = "SEO after webhook";
  assert.match(await (await frontend(state.path)).text(), /Published before webhook/);

  async function postWebhook(body, signedWith = key, secondsAgo = 0) {
    const timestamp = String(Math.floor(Date.now() / 1000) - secondsAgo);
    return frontend("/api/revalidate", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-rivington-timestamp": timestamp,
        "x-rivington-signature": signature(signedWith, `${timestamp}.${body}`),
      },
      body,
    });
  }
  const event = JSON.stringify({ id: randomUUID(), type: "page.updated", paths: [state.path] });
  assert.equal((await postWebhook(event, "wrong")).status, 401);
  assert.equal((await postWebhook(event, key, 301)).status, 401);
  assert.equal((await postWebhook("not json")).status, 400);
  assert.equal((await postWebhook("x".repeat(8193))).status, 413);
  const publicationCheck = performance.now();
  assert.deepEqual(await (await postWebhook(event)).json(), { status: "revalidated" });
  assert.deepEqual(await (await postWebhook(event)).json(), { status: "duplicate" });
  const updated = await (await frontend(state.path)).text();
  assert.match(updated, /Published after webhook/);
  assert.match(updated, /<title>SEO after webhook<\/title>/);
  context.diagnostic(`Local webhook and first observed content plus SEO refresh: ${Math.round(performance.now() - publicationCheck)} ms`);

  const timestamp = String(Math.floor(Date.now() / 1000));
  const query = new URLSearchParams({ id: "321", ts: timestamp, path: state.path });
  assert.equal((await frontend("/api/preview?" + query)).status, 401);
  query.set("sig", signature(previewKey, `${timestamp}.321.${state.path}`));
  const preview = await frontend("/api/preview?" + query);
  assert.equal(preview.status, 303, await preview.text());
  assert.equal(preview.headers.get("location"), state.path);
  assert.equal(preview.headers.get("referrer-policy"), "no-referrer");
  const cookie = preview.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  assert.match(cookie, /rivington_preview=/);
  const previewHtml = await (await frontend(state.path, { headers: { cookie } })).text();
  assert.match(previewHtml, /Private draft heading/);
  assert.match(previewHtml, /noindex/);
  assert.doesNotMatch(await (await frontend(state.path)).text(), /Private draft heading/);
  assert.equal((await frontend("/api/exit-preview", {
    method: "POST", headers: { cookie, origin: "https://unrelated.example" },
  })).status, 403);
  const exit = await frontend("/api/exit-preview", { method: "POST", headers: { cookie, origin } });
  assert.equal(exit.status, 303);
  assert.match(exit.headers.getSetCookie().join("; "), /rivington_preview=;/);

  query.set("revision", "654");
  assert.equal((await frontend("/api/preview?" + query)).status, 401, "saved-preview signature cannot authorize a revision");
  query.set("sig", signature(previewKey, `${timestamp}.321.${state.path}.654`));
  const revisionPreview = await frontend("/api/preview?" + query);
  assert.equal(revisionPreview.status, 303);
  const revisionCookie = revisionPreview.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  const revisionPage = await frontend(state.path, { headers: { cookie: revisionCookie } });
  assert.match(revisionPage.headers.get("cache-control"), /private.*no-store/);
  const revisionHtml = await revisionPage.text();
  assert.match(revisionHtml, /Unsaved ACF revision heading/);
  assert.match(revisionHtml, /Unsaved editor body/);
  assert.match(revisionHtml, /noindex/);
  const publicHtml = await (await frontend(state.path)).text();
  assert.doesNotMatch(publicHtml, /Unsaved ACF revision heading|Unsaved editor body/);
  query.set("revision", "655");
  assert.equal((await frontend("/api/preview?" + query)).status, 401, "revision cannot be replaced");
  query.set("sig", signature(previewKey, `${timestamp}.321.${state.path}.655`));
  const missingRevision = await frontend("/api/preview?" + query);
  assert.equal(missingRevision.status, 404);
  assert.deepEqual(missingRevision.headers.getSetCookie(), []);

  state.robots = "noindex, nofollow";
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "seo.updated" }));
  assert.match(await (await frontend(state.path)).text(), /noindex/);
  assert.ok(!(await (await frontend("/sitemap.xml")).text()).includes(origin + state.path));

  state.previousPath = state.path;
  state.path += "-moved";
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "page.updated", paths: [state.previousPath, state.path] }));
  const moved = await frontend(state.previousPath);
  assert.equal(moved.status, 308);
  assert.equal(moved.headers.get("location"), state.path);

  state.published = false;
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "page.deleted", paths: [state.path] }));
  assert.equal((await frontend(state.path)).status, 404);

  const { projects } = JSON.parse(readFileSync("wordpress/portfolio-seed.json", "utf8"));
  const { pages } = JSON.parse(readFileSync("wordpress/content-seed.json", "utf8"));
  const home = pages.find((page) => page.sourceKey === "index");
  const [firstProject, ...otherProjects] = projects;
  const lastProject = otherProjects.at(-1);
  const editedShortTitle = "Edited Portfolio heading";
  const editedImage = "/assets/portfolio-fixture.jpg";
  const editedAlt = "WordPress portfolio gallery alternative text";
  const edited = {
    slug: firstProject.slug,
    fields: firstProject.fields.map((field) => {
      if (field.key === firstProject.work.short.$field) return { ...field, value: editedShortTitle };
      if (field.key === firstProject.story.gallery[0][0].$field) return { ...field, value: editedImage, alt: editedAlt };
      return field;
    }),
  };
  state.home = {
    databaseId: 198,
    sourceKey: "index",
    path: "/",
    title: home.title,
    description: home.description,
    fields: home.fields.map((field) => {
      if (field.key === "contact_hours") return { ...field, value: "Monday: 10:00 AM–4:00 PM\nTuesday: Closed" };
      if (field.key === "contact_map_grayscale") return { ...field, value: "0" };
      if (field.key === "contact_studio_map") return { ...field, value: "https://www.google.com/maps/embed?pb=alternate-map" };
      return field;
    }),
    portfolio: [{ slug: lastProject.slug, fields: lastProject.fields }, edited],
  };
  const loadHome = async () => {
    const event = JSON.stringify({ id: randomUUID(), type: "page.updated", paths: ["/"] });
    assert.equal((await postWebhook(event)).status, 200);
    const response = await frontend("/");
    assert.equal(response.status, 200, output);
    return presentationData(await response.text());
  };
  const portfolioData = await loadHome();
  assert.equal(portfolioData.groups.contact.entries[0].contact.hours, "Monday: 10:00 AM–4:00 PM\nTuesday: Closed");
  assert.equal(portfolioData.groups.contact.entries[0].contact.studioMap, "https://www.google.com/maps/embed?pb=alternate-map");
  assert.equal(portfolioData.groups.contact.entries[0].contact.mapGrayscale, "0");
  assert.equal(portfolioData.groups.work.entries.length, 2);
  assert.equal(portfolioData.projectStories.length, 2);
  assert.equal(portfolioData.indexPreviews.length, 2);
  assert.equal(portfolioData.groups.work.entries[0].short, lastProject.title);
  assert.equal(portfolioData.groups.work.entries[1].short, editedShortTitle);
  assert.deepEqual(portfolioData.projectStories[1].gallery[0], [editedImage, editedAlt]);
  assert.equal(portfolioData.projectStories[0].gallery.length, lastProject.story.gallery.length);
  assert.equal(portfolioData.projectStories[0].chapters.length, lastProject.story.chapters.length);

  state.home.portfolio = [];
  state.home.fields = state.home.fields.map((field) => field.key === "contact_studio_map"
    ? { ...field, value: "https://www.google.com.example/maps/embed?pb=invalid" }
    : field);
  const emptyPortfolio = await loadHome();
  assert.equal(emptyPortfolio.groups.contact.entries[0].contact.studioMap, "");
  assert.deepEqual(emptyPortfolio.groups.work.entries, []);
  assert.deepEqual(emptyPortfolio.projectStories, []);
  assert.deepEqual(emptyPortfolio.indexPreviews, []);

  state.previewPortfolio = [edited];
  const homeTimestamp = String(Math.floor(Date.now() / 1000));
  const homePreviewQuery = new URLSearchParams({
    id: String(state.home.databaseId),
    ts: homeTimestamp,
    path: "/",
    sig: signature(previewKey, `${homeTimestamp}.${state.home.databaseId}./`),
  });
  const homePreview = await frontend("/api/preview?" + homePreviewQuery);
  assert.equal(homePreview.status, 303, await homePreview.text());
  const homeCookie = homePreview.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const privateHome = presentationData(await (await frontend("/", { headers: { cookie: homeCookie } })).text());
  assert.deepEqual(privateHome.groups.work.entries.map((entry) => entry.short), [editedShortTitle]);
  assert.deepEqual(presentationData(await (await frontend("/")).text()), emptyPortfolio);

  state.home.portfolio = null;
  const unmigratedPortfolio = await loadHome();
  assert.equal(unmigratedPortfolio.groups.work.entries.length, 10);
  assert.equal(unmigratedPortfolio.groups.work.entries[0].short, firstProject.title);

  state.home.portfolio = projects.map(({ slug, fields }) => ({ slug, fields }));
  assert.deepEqual(await loadHome(), unmigratedPortfolio, "The unchanged migrated Portfolio preserves all prototype presentation data");

  state.oldPortfolioTemplateSchema = true;
  assert.deepEqual(await loadHome(), unmigratedPortfolio, "A deployed plugin without templateSlug still renders Work");
  state.oldPortfolioTemplateSchema = false;

  const newProject = {
    slug: "new-work-fixture",
    templateSlug: null,
    fields: [
      { key: "heading", value: "A new project" },
      { key: "summary", value: "An edit from WordPress." },
      { key: "hero", value: editedImage, alt: editedAlt },
      { key: "body", value: '<p>Project detail.<script>unsafeProjectCode()</script></p>' },
    ],
  };
  const originalProjectPath = `/work/${firstProject.slug}`;
  state.home.portfolio[0] = { ...state.home.portfolio[0], slug: "renamed-pink-pony", templateSlug: firstProject.slug };
  state.home.portfolio.push(newProject);
  state.workRedirect = { from: originalProjectPath, to: "/work/renamed-pink-pony" };
  const expanded = await loadHome();
  assert.equal(expanded.groups.work.entries.length, 11);
  assert.deepEqual(expanded.groups.work.entries.slice(0, 10), unmigratedPortfolio.groups.work.entries);
  assert.deepEqual(expanded.projectStories[10].gallery[0], [editedImage, editedAlt]);
  assert.equal(expanded.workPaths[0], state.workRedirect.to);
  assert.equal(expanded.workPaths[10], "/work/new-work-fixture");
  assert.doesNotMatch(JSON.stringify(expanded.projectStories[10]), /unsafeProjectCode/);
  assert.equal((await frontend("/work")).status, 200);
  const deckAlias = await frontend("/project");
  assert.equal(deckAlias.status, 308);
  assert.equal(deckAlias.headers.get("location"), "/work");
  const projectAlias = await frontend("/project/renamed-pink-pony?ref=studio");
  assert.equal(projectAlias.status, 308);
  assert.equal(projectAlias.headers.get("location"), "/work/renamed-pink-pony?ref=studio");
  const newWork = await frontend("/work/new-work-fixture");
  assert.equal(newWork.status, 200);
  assert.match(await newWork.text(), /data-work-route="\/work\/new-work-fixture"/);
  const repeatedGallery = [
    { key: "portfolio_gallery", value: "1" },
    ...Array.from({ length: 12 }, (_, index) => ({
      key: `portfolio_gallery_${index + 1}`,
      value: `/assets/gallery-${index + 1}.jpg`,
      alt: `Gallery alt ${index + 1}`,
      width: 1200,
      height: 800,
    })),
  ];
  const legacyNewProjectFields = newProject.fields;
  newProject.fields = [...legacyNewProjectFields, ...repeatedGallery];
  const editableFirstProject = state.home.portfolio[0];
  const originalFirstFields = editableFirstProject.fields;
  editableFirstProject.fields = [...originalFirstFields, ...repeatedGallery];
  const resized = await loadHome();
  assert.equal(resized.projectStories[0].gallery.length, 12);
  assert.deepEqual(resized.groups.work.entries[0], expanded.groups.work.entries[0]);
  assert.deepEqual(resized.indexPreviews[0], expanded.indexPreviews[0]);
  assert.deepEqual(resized.projectStories[10].gallery[11], ["/assets/gallery-12.jpg", "Gallery alt 12", 1200, 800]);
  assert.deepEqual(presentationData(await (await frontend("/work/new-work-fixture")).text()).projectStories[10],
    resized.projectStories[10]);
  editableFirstProject.fields = originalFirstFields;
  newProject.fields = [...legacyNewProjectFields, { key: "gallery_1", value: "/assets/legacy.jpg" }, repeatedGallery[0]];
  assert.deepEqual((await loadHome()).projectStories[10].gallery[0], [editedImage, editedAlt]);
  newProject.fields = legacyNewProjectFields;
  assert.deepEqual(await (await slideMetadata("/work/new-work-fixture")).json(), {
    title: "A new project", description: "An edit from WordPress.",
  });
  const oldWork = await frontend(originalProjectPath);
  assert.equal(oldWork.status, 308);
  assert.equal(oldWork.headers.get("location"), state.workRedirect.to);

  const draftProject = { ...newProject, slug: "private-project", fields: [
    { key: "heading", value: "Private Portfolio project" }, { key: "hero", value: editedImage, alt: editedAlt },
  ] };
  state.projectDraft = { databaseId: 433, sourceKey: "portfolio", path: "/work/private-project",
    title: "Private Portfolio project", fields: draftProject.fields, portfolio: [draftProject] };
  const projectTimestamp = String(Math.floor(Date.now() / 1000));
  const projectQuery = new URLSearchParams({ id: "433", ts: projectTimestamp, path: state.projectDraft.path,
    sig: signature(previewKey, `${projectTimestamp}.433.${state.projectDraft.path}`) });
  const projectPreview = await frontend("/api/preview?" + projectQuery);
  assert.equal(projectPreview.status, 303);
  const projectCookie = projectPreview.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  const privateProject = await frontend(state.projectDraft.path, { headers: { cookie: projectCookie } });
  assert.equal(privateProject.status, 200);
  const privateProjectHtml = await privateProject.text();
  assert.match(privateProjectHtml, /noindex/);
  assert.equal(presentationData(privateProjectHtml).groups.work.entries.at(-1).short, "Private Portfolio project");
  assert.equal((await frontend(state.projectDraft.path)).status, 404);
  assert.equal((await slideMetadata(state.projectDraft.path, { headers: { cookie: projectCookie } })).status, 404);
  assert.doesNotMatch(await (await frontend("/")).text(), /Private Portfolio project/);
  state.projectDraft = null;
  state.workRedirect = null;
  state.home.portfolio = projects.map(({ slug, fields }) => ({ slug, fields }));

  state.workPage = { databaseId: 496, sourceKey: "work", path: "/work", title: "Work CMS record", description: "", fields: [
    { key: "seo_title", value: "Work ACF SEO title" },
    { key: "seo_description", value: "Work ACF SEO description" },
    { key: "seo_image", value: "/wp-content/uploads/work-sharing.jpg", alt: "Work sharing photo", width: 1200, height: 630 },
  ] };
  state.workSeoTitle = "Work draft SEO title";
  let fallbackHtml = await (await frontend("/work")).text();
  assert.match(fallbackHtml, /<title>Work<\/title>/);
  assert.doesNotMatch(fallbackHtml, /Work draft SEO title/);
  const workTimestamp = String(Math.floor(Date.now() / 1000));
  const workPreviewQuery = new URLSearchParams({ id: "496", ts: workTimestamp, path: "/work",
    sig: signature(previewKey, `${workTimestamp}.496./work`) });
  const workPreview = await frontend("/api/preview?" + workPreviewQuery);
  assert.equal(workPreview.status, 303);
  const workCookie = workPreview.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  const privateWork = await (await frontend("/work", { headers: { cookie: workCookie } })).text();
  assert.match(privateWork, /<title>Work draft SEO title<\/title>/);
  assert.match(privateWork, /noindex/);
  assert.equal(presentationData(privateWork).projectStories.length, 10);

  state.workPublished = true;
  state.workSeoTitle = "Work published SEO title";
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "page.updated", paths: ["/work"] }));
  const publicWork = await (await frontend("/work")).text();
  assert.match(publicWork, /<title>Work published SEO title<\/title>/);
  assert.match(publicWork, /Editorial Work description/);
  assert.match(publicWork, /Work social title/);
  assert.ok(publicWork.includes(`rel="canonical" href="${origin}/work"`));
  assert.deepEqual(presentationData(publicWork), unmigratedPortfolio);

  state.workSeoTitle = "Work metadata after webhook";
  assert.match(await (await frontend("/work")).text(), /Work published SEO title/);
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "seo.updated", paths: ["/work"] }));
  assert.match(await (await frontend("/work")).text(), /Work metadata after webhook/);
  assert.deepEqual(await (await slideMetadata("/work")).json(), {
    title: "Work metadata after webhook", description: "Editorial Work description",
  });

  state.workAioseoDisabled = true;
  await postWebhook(JSON.stringify({ id: randomUUID(), type: "seo.updated", paths: ["/work"] }));
  const acfWork = await (await frontend("/work")).text();
  assert.match(acfWork, /<title>Work ACF SEO title<\/title>/);
  assert.match(acfWork, /Work ACF SEO description/);
  assert.match(acfWork, /property="og:image" content="[^"]*\/wp-content\/uploads\/work-sharing\.jpg"/);
  assert.match(acfWork, /property="og:image:alt" content="Work sharing photo"/);
  assert.deepEqual(presentationData(acfWork), unmigratedPortfolio);

  state.oldPortfolioSchema = true;
  assert.deepEqual(await loadHome(), unmigratedPortfolio);

  const aboutTitle = home.fields.find(field => field.key === "field_167");
  const troyTitle = home.fields.find(field => field.key === "field_174");
  state.aboutSlides = [
    { index: 0, path: "/about", fields: [{ key: aboutTitle.key, value: "Edited About overview" }] },
    { index: 1, path: "/about/troy-rivington", fields: [{ key: troyTitle.key, value: "Edited Troy profile" }] },
  ];
  let aboutData = (await loadHome()).groups.about.entries;
  assert.equal(aboutData[0].title, "Edited About overview");
  assert.equal(aboutData[1].title, "Edited Troy profile");
  assert.equal(aboutData[1].second, unmigratedPortfolio.groups.about.entries[1].second);

  const priorProfile = state.aboutSlides[1].path;
  state.aboutSlides[1].path = "/about/renamed-profile";
  state.aboutSlides[1].fields[0].value = "Renamed profile heading";
  state.aboutRedirect = { from: priorProfile, to: state.aboutSlides[1].path };
  aboutData = (await loadHome()).groups.about.entries;
  const profile = await frontend(state.aboutSlides[1].path);
  assert.equal(profile.status, 200);
  const profileHtml = await profile.text();
  assert.match(profileHtml, /data-about-slide="1"/);
  assert.match(profileHtml, /data-about-paths="[^"]*renamed-profile/);
  assert.match(profileHtml, /<title>WordPress profile SEO title<\/title>/);
  assert.match(profileHtml, /name="description" content="WordPress profile SEO description"/);
  assert.deepEqual(await (await slideMetadata(state.aboutSlides[1].path)).json(), {
    title: "WordPress profile SEO title", description: "WordPress profile SEO description",
  });
  assert.equal(aboutData[1].title, "Renamed profile heading");
  assert.deepEqual(presentationData(profileHtml).groups.about.entries, aboutData);
  const oldProfile = await frontend(priorProfile);
  assert.equal(oldProfile.status, 308);
  assert.equal(oldProfile.headers.get("location"), state.aboutSlides[1].path);
  state.aboutSlides = null;

  const quote = pages.find((page) => page.sourceKey === "quote");
  state.service = {
    ...quote, databaseId: 202,
    fields: quote.fields.map(field => field.key === "typeform_embed"
      ? { ...field, value: "ReplacementForm123" } : field),
  };
  const quoteHtml = await (await frontend("/quote")).text();
  assert.match(quoteHtml, /data-tf-live="ReplacementForm123"/);
  assert.doesNotMatch(quoteHtml, /id="quote-form"/);

  const service = pages.find((page) => page.sourceKey === "architectural-design");
  state.service = { ...service, databaseId: 194 };
  state.published = true;
  state.navigation = [
    { label: "Home", href: "/#intro", role: "intro", children: [] },
    { label: "Work", href: "/#work", role: "work", children: [] },
    { label: "About", href: "/#about", role: "about", children: [] },
    { label: "Services", href: "/#services", role: "services", children: [
      { label: "Shared Architecture", href: service.path },
    ] },
    { label: "Studio Updates", href: state.path, role: null, children: [] },
    { label: "More from the Studio", href: "/press", role: null, children: [
      { label: "Shared Reviews", href: "/reviews" },
    ] },
    { label: "Contact", href: "/#contact", role: "contact", children: [] },
    { label: "Portfolio", href: "/#portfolio", role: "portfolio", children: [] },
    { label: "Get a quote", href: "/quote", role: "quote", children: [] },
    { label: "<script>navigationFixture()</script>", href: "/press", role: null, children: [] },
    { label: "Unsafe navigation link", href: "javascript:unsafeNavigationFixture()", role: null, children: [] },
  ];

  async function loadSharedNavigationPages() {
    assert.equal((await postWebhook(JSON.stringify({ id: randomUUID(), type: "global.updated" }))).status, 200);
    return Promise.all(["/", service.path, state.path].map(async (path) => {
      const response = await frontend(path);
      assert.equal(response.status, 200, `${path} renders with the shared navigation`);
      return response.text();
    }));
  }

  const centralMenuPages = await loadSharedNavigationPages();
  for (const html of centralMenuPages) {
    assert.ok(/<a\b[^>]*>(?:<span[^>]*>[^<]*<\/span>)?Studio Updates<\/a>/.test(html), "The shared standard-page link is rendered");
    assert.ok(html.includes(`href="${state.path}"`), "The link uses the public page path");
    assert.ok(new RegExp(`<a\\b[^>]*href="${service.path}"[^>]*>Shared Architecture<\\/a>`).test(html), "The shared Services submenu is rendered");
    assert.ok(/<a\b[^>]*href="\/reviews"[^>]*>Shared Reviews<\/a>/.test(html), "Generic submenus share the same navigation model");
    assert.ok(html.indexOf("Studio Updates") < html.indexOf("More from the Studio"), "The initial menu order is preserved");
    assert.ok(!html.includes("<script>navigationFixture()</script>"), "Menu labels cannot inject scripts");
    assert.ok(!html.includes("Unsafe navigation link") && !html.includes('href="javascript:unsafeNavigationFixture()"'), "Unsafe links are omitted");
  }
  assert.ok(centralMenuPages[1].includes('aria-current="page"'), "The active Service item is marked");

  state.navigation.find((item) => item.href === state.path).label = "Renamed Studio Updates";
  const movedNavigationItem = state.navigation.splice(4, 1)[0];
  state.navigation.splice(5, 0, movedNavigationItem);
  assert.ok(!(await (await frontend("/")).text()).includes("Renamed Studio Updates"), "The shared menu uses the published cache before invalidation");
  for (const html of await loadSharedNavigationPages()) {
    assert.ok(/<a\b[^>]*>(?:<span[^>]*>[^<]*<\/span>)?Renamed Studio Updates<\/a>/.test(html), "The central rename reaches each layout after invalidation");
    assert.ok(!/<a\b[^>]*>(?:<span[^>]*>[^<]*<\/span>)?Studio Updates<\/a>/.test(html), "The older label is gone");
    assert.ok(html.indexOf("More from the Studio") < html.indexOf("Renamed Studio Updates"), "The changed menu order is reflected");
  }

  state.oldNavigationSchema = true;
  const legacyMenuPages = await loadSharedNavigationPages();
  for (const html of legacyMenuPages) {
    assert.ok(!/Renamed Studio Updates|Shared Architecture/.test(html), "The unavailable menu schema falls back without cached shared labels");
  }
  assert.ok(legacyMenuPages[0].includes('class="stage-nav"'), "Home keeps the legacy stage navigation");
  assert.ok(legacyMenuPages[1].includes('class="services-menu"'), "Service pages retain their legacy Service menu");
  assert.ok(legacyMenuPages[2].includes('href="/work"'), "Standard pages link to Work on older WordPress installations");

  if (process.env.QA_CHROMIUM_PATH) {
    state.oldNavigationSchema = false;
    state.navigation = state.navigation.filter((item) => !["services", "portfolio"].includes(item.role));
    await loadSharedNavigationPages();
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM_PATH });
    context.after(() => browser.close());
    const tab = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    const pageErrors = [];
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    await tab.goto(origin + "/#work");
    assert.equal(await tab.locator(".stage-nav .services-menu:not(.navigation-submenu), .stage-nav .index-button").count(), 0);
    await tab.locator(".slide.is-active .work-view").click();
    await tab.getByRole("dialog", { name: "Project story" }).waitFor();
    const imagePosition = tab.locator(".project-gallery__position span");
    assert.match(await imagePosition.textContent(), /01\s*\/\s*16/);
    await tab.getByRole("button", { name: "Next project image" }).click();
    assert.match(await imagePosition.textContent(), /02\s*\/\s*16/);
    await tab.goto(origin + service.path);
    assert.ok(await tab.locator(".detail-gallery").isVisible());
    assert.deepEqual(pageErrors, [], "Home and Service behavior survives removing the optional menu controls");
    await tab.close();
  }

  state.graphqlDown = true;
  const outage = await frontend(state.path + "-uncached");
  assert.equal(outage.status, 500);
  assert.doesNotMatch(await outage.text(), /Fixture outage|fixture:\w+/);
});
