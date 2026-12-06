import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { NavigationItem, NavigationLink } from "@/content/navigation";
import { aboutRoutes } from "@/content/about";
import { isWorkProject, workPath, workRoot } from "@/content/work";

import fixture from "../../../wordpress/content-seed.json";
import navigationSeed from "../../../wordpress/navigation-seed.json";
import portfolioSeed from "../../../wordpress/portfolio-seed.json";
import { wordpressAuthorization, wordpressGraphql } from "./config";
import { sitePath } from "./paths";
import {
  CONTENT_REVALIDATE_AFTER,
  CONTENT_TAG,
  fetchWordPressJson,
  record,
} from "./transport";

export interface SiteField {
  key: string;
  value: string;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface SiteProject {
  slug: string;
  templateSlug?: string | null;
  fields: SiteField[];
}

export interface SitePage {
  databaseId: number;
  sourceKey: string;
  path: string;
  title: string;
  description: string;
  fields: SiteField[];
  portfolio?: SiteProject[];
}

export interface SiteRoute {
  path: string;
  modifiedAt?: string;
}

interface AboutSlideContent {
  index: number;
  path: string;
  fields: SiteField[];
}

const ABOUT_QUERY = /* GraphQL */ `
  query RivingtonAboutSlides {
    rivingtonAboutSlides { index path fields { key value alt width height } }
  }
`;

const PAGE_QUERY = /* GraphQL */ `
  fragment RivingtonEditablePage on RivingtonPage {
    databaseId
    sourceKey
    path
    title
    description
    fields { key value alt width height }
  }

  query RivingtonPage($path: String!, $draftId: Int) {
    rivingtonPage(path: $path, draftId: $draftId) {
      ...RivingtonEditablePage
    }
  }
`;

const LEGACY_PORTFOLIO_QUERY = PAGE_QUERY.replace(
  "    fields { key value alt width height }",
  "    fields { key value alt width height }\n    portfolio { slug fields { key value alt width height } }",
);
const PORTFOLIO_QUERY = LEGACY_PORTFOLIO_QUERY.replace("portfolio { slug fields", "portfolio { slug templateSlug fields");

const ROUTES_QUERY = /* GraphQL */ `
  query RivingtonRoutes($first: Int!, $after: String) {
    rivingtonRoutes(first: $first, after: $after) {
      nodes { path modifiedAt }
      pageInfo { hasNextPage endCursor }
    }
  }
`;

const REDIRECT_QUERY = /* GraphQL */ `
  query RivingtonRedirect($path: String!) {
    rivingtonRedirect(path: $path)
  }
`;

const NAVIGATION_QUERY = /* GraphQL */ `
  query RivingtonNavigation {
    rivingtonNavigation { label href role children { label href } }
  }
`;

class WordPressSchemaError extends Error {
  constructor(operation: string) {
    super(`The WordPress response for ${operation} did not match the site schema.`);
  }
}

class PortfolioSchemaUnavailable extends Error {}
class PortfolioTemplateUnavailable extends Error {}
class NavigationSchemaUnavailable extends Error {}
class AboutSchemaUnavailable extends Error {}

async function execute(
  endpoint: string,
  operationName: string,
  query: string,
  variables: Record<string, string | number | null>,
  draft = false,
): Promise<Record<string, unknown>> {
  const payload = record(await fetchWordPressJson(new URL(endpoint), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      ...(draft ? { authorization: wordpressAuthorization() } : {}),
    },
    body: JSON.stringify({ operationName, query, variables }),
  }));

  const data = record(payload?.data);
  if (query.includes("portfolio {") && Array.isArray(payload?.errors) && payload.errors.length &&
      payload.errors.every(error => /^Cannot query field "portfolio" on type "RivingtonPage"\./.test(String(record(error)?.message)))) {
    throw new PortfolioSchemaUnavailable();
  }
  if (query.includes("portfolio { slug templateSlug") && Array.isArray(payload?.errors) && payload.errors.length &&
      payload.errors.every(error => /^Cannot query field "templateSlug" on type "RivingtonPortfolioProject"\./.test(String(record(error)?.message)))) {
    throw new PortfolioTemplateUnavailable();
  }
  if (query === NAVIGATION_QUERY && Array.isArray(payload?.errors) && payload.errors.length &&
      payload.errors.every(error => /^Cannot query field "rivingtonNavigation" on type "[^"]+"\./.test(String(record(error)?.message)))) {
    throw new NavigationSchemaUnavailable();
  }
  if (query === ABOUT_QUERY && Array.isArray(payload?.errors) && payload.errors.length &&
      payload.errors.every(error => /^Cannot query field "rivingtonAboutSlides" on type "[^"]+"\./.test(String(record(error)?.message)))) {
    throw new AboutSchemaUnavailable();
  }
  if (!data || (Array.isArray(payload?.errors) && payload.errors.length)) {
    throw new WordPressSchemaError(operationName);
  }
  return data;
}

function normalizePage(value: unknown, path: string): SitePage | null {
  if (value === null) return null;

  const page = record(value);
  if (
    !page ||
    typeof page.databaseId !== "number" || !Number.isSafeInteger(page.databaseId) || page.databaseId <= 0 ||
    typeof page.sourceKey !== "string" || !/^[a-z\d_-]{1,100}$/i.test(page.sourceKey) ||
    sitePath(page.path) !== path ||
    typeof page.title !== "string" ||
    (page.description != null && typeof page.description !== "string") ||
    !Array.isArray(page.fields)
  ) {
    throw new WordPressSchemaError("RivingtonPage");
  }

  const portfolio = normalizePortfolio(page.portfolio);
  return {
    databaseId: page.databaseId,
    sourceKey: page.sourceKey,
    path,
    title: page.title,
    description: page.description ?? "",
    fields: normalizeFields(page.fields),
    portfolio,
  };
}

function normalizeFields(items: unknown[]): SiteField[] {
  const observedKeys = new Set<string>();
  return items.map((item: unknown) => {
    const field = record(item);
    if (
      !field || typeof field.key !== "string" || field.key.length > 180 ||
      observedKeys.has(field.key) || typeof field.value !== "string" ||
      (field.alt != null && typeof field.alt !== "string")
    ) {
      throw new WordPressSchemaError("RivingtonPage");
    }
    observedKeys.add(field.key);
    const width = positiveDimension(field.width);
    const height = positiveDimension(field.height);
    return { key: field.key, value: field.value, alt: field.alt, width, height };
  });
}

function normalizePortfolio(value: unknown): SitePage["portfolio"] {
  if (value == null) return undefined;
  if (!Array.isArray(value)) throw new WordPressSchemaError("RivingtonPage");
  const slugs = new Set<string>();
  return value.flatMap(item => {
    const project = record(item);
    if (!project || typeof project.slug !== "string" || !Array.isArray(project.fields)) return [];
    const path = workPath(project.slug);
    if (!path || slugs.has(path)) return [];
    try {
      const fields = normalizeFields(project.fields);
      slugs.add(path);
      const templateSlug = typeof project.templateSlug === "string" ? project.templateSlug
        : project.templateSlug === null ? null : undefined;
      return [{ slug: path.slice(workRoot.length + 1), templateSlug, fields }];
    } catch (error) {
      if (!(error instanceof WordPressSchemaError)) throw error;
      return [];
    }
  });
}

function positiveDimension(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

const sharedCache = { tags: [CONTENT_TAG], revalidate: CONTENT_REVALIDATE_AFTER };

const readAboutSlides = unstable_cache(async (endpoint: string): Promise<AboutSlideContent[] | null> => {
  const data = await execute(endpoint, "RivingtonAboutSlides", ABOUT_QUERY, {});
  if (data.rivingtonAboutSlides === null) return null;
  if (!Array.isArray(data.rivingtonAboutSlides)) throw new WordPressSchemaError("RivingtonAboutSlides");
  const indexes = new Set<number>();
  const paths = new Set<string>();
  return data.rivingtonAboutSlides.map(item => {
    const slide = record(item);
    const path = sitePath(slide?.path);
    const index = slide?.index;
    if (!path || path === "/" || paths.has(path) || typeof index !== "number" ||
        !Number.isInteger(index) || index < 0 || index >= aboutRoutes.length ||
        indexes.has(index) || !Array.isArray(slide?.fields)) {
      throw new WordPressSchemaError("RivingtonAboutSlides");
    }
    indexes.add(index);
    paths.add(path);
    return { index, path, fields: normalizeFields(slide.fields) };
  });
}, ["rivington-about-slides"], sharedCache);

export const getAboutSlides = cache(async (): Promise<AboutSlideContent[] | null> => {
  const endpoint = wordpressGraphql();
  if (!endpoint) return aboutRoutes.map(({ path }, index) => ({ index, path, fields: [] }));
  try {
    return await readAboutSlides(endpoint.href);
  } catch (error) {
    if (!(error instanceof AboutSchemaUnavailable)) throw error;
    return null;
  }
});

function normalizeNavigationLink(value: unknown): NavigationLink {
  const link = record(value);
  if (typeof link?.label !== "string" || typeof link.href !== "string") {
    throw new WordPressSchemaError("RivingtonNavigation");
  }
  return { label: link.label, href: link.href };
}

const readNavigation = unstable_cache(async (endpoint: string): Promise<NavigationItem[] | null> => {
  const data = await execute(endpoint, "RivingtonNavigation", NAVIGATION_QUERY, {});
  const items = data.rivingtonNavigation;
  if (items === null) return null;
  if (!Array.isArray(items)) throw new WordPressSchemaError("RivingtonNavigation");
  return items.map(item => {
    const entry = record(item);
    const link = normalizeNavigationLink(entry);
    if (!entry || (entry.role != null && typeof entry.role !== "string") || !Array.isArray(entry.children)) {
      throw new WordPressSchemaError("RivingtonNavigation");
    }
    return { ...link, role: entry.role, children: entry.children.map(normalizeNavigationLink) };
  });
}, ["rivington-website-navigation"], sharedCache);

export const getNavigation = cache(async () => {
  const endpoint = wordpressGraphql();
  if (!endpoint) return navigationSeed.items;
  try {
    return await readNavigation(endpoint.href);
  } catch (error) {
    if (!(error instanceof NavigationSchemaUnavailable)) throw error;
    return null;
  }
});

async function readPage(endpoint: string, path: string, draftId: number | null = null, revisionId?: number) {
  const variables: Record<string, string | number | null> = { path, draftId };
  if (revisionId !== undefined) variables.revisionId = revisionId;
  const withRevision = (query: string) => revisionId === undefined ? query : query
    .replace("$draftId: Int)", "$draftId: Int, $revisionId: Int!)")
    .replace("draftId: $draftId)", "draftId: $draftId, revisionId: $revisionId)");
  const draft = draftId !== null;
  const query = path === "/" || isWorkProject(path) ? PORTFOLIO_QUERY : PAGE_QUERY;
  const request = (operation: string) => execute(endpoint, "RivingtonPage", withRevision(operation), variables, draft);
  const data = await request(query).catch(error => {
    if (!(error instanceof PortfolioTemplateUnavailable)) throw error;
    return request(LEGACY_PORTFOLIO_QUERY);
  }).catch(error => {
    if (!(error instanceof PortfolioSchemaUnavailable)) throw error;
    return request(PAGE_QUERY);
  });
  return normalizePage(data.rivingtonPage, path);
}

const readPublishedPage = unstable_cache(readPage, ["rivington-page-portfolio"], sharedCache);

const readRoutes = unstable_cache(async (endpoint: string) => {
  const routes = new Map<string, SiteRoute>();
  const seenCursors = new Set<string>();
  let after: string | null = null;

  do {
    const data = await execute(endpoint, "RivingtonRoutes", ROUTES_QUERY, { first: 100, after });
    const connection = record(data.rivingtonRoutes);
    const pageInfo = record(connection?.pageInfo);
    if (!Array.isArray(connection?.nodes) || !pageInfo || typeof pageInfo.hasNextPage !== "boolean") {
      throw new WordPressSchemaError("RivingtonRoutes");
    }

    for (const node of connection.nodes as unknown[]) {
      const route = record(node);
      const path = sitePath(route?.path);
      if (!path) throw new WordPressSchemaError("RivingtonRoutes");
      const modified = typeof route?.modifiedAt === "string" ? Date.parse(route.modifiedAt) : NaN;
      routes.set(path, { path, modifiedAt: Number.isFinite(modified) ? new Date(modified).toISOString() : undefined });
    }

    if (!pageInfo.hasNextPage) break;
    const cursor = pageInfo.endCursor;
    if (typeof cursor !== "string" || seenCursors.has(cursor) || seenCursors.size >= 500) {
      throw new WordPressSchemaError("RivingtonRoutes");
    }
    seenCursors.add(cursor);
    after = cursor;
  } while (after);

  return [...routes.values()];
}, ["rivington-routes-v1"], sharedCache);

const readRedirect = unstable_cache(async (endpoint: string, path: string) => {
  const data = await execute(endpoint, "RivingtonRedirect", REDIRECT_QUERY, { path });
  if (data.rivingtonRedirect === null) return null;
  const destination = sitePath(data.rivingtonRedirect);
  if (!destination || destination === path) throw new WordPressSchemaError("RivingtonRedirect");
  return destination;
}, ["rivington-redirect-v1"], sharedCache);

function fallbackWorkPage(path: string, home: SitePage | null): SitePage | null {
  if (!home) return null;
  if (path === workRoot) {
    return { databaseId: 0, sourceKey: "work", path, title: "Work", description: "", fields: [] };
  }

  const slug = path.slice(workRoot.length + 1);
  const project = home.portfolio?.find(entry => entry.slug === slug);
  const template = portfolioSeed.projects.find(entry => entry.slug === (project?.templateSlug ?? slug));
  if (!project && (home.portfolio || !template)) return null;
  const fields = project?.fields ?? home.fields;
  const field = (key?: string) => fields.find(item => item.key === key)?.value;
  const title = field("heading") || field(template?.work.title.$field) || template?.title;
  if (!title) return null;
  return {
    databaseId: 0,
    sourceKey: "portfolio",
    path,
    title,
    description: field("summary") || field(template?.work.description.$field) || "",
    fields: [],
  };
}

export function portfolioWithPreview(home: SitePage, preview: SiteProject): SiteProject[] {
  const fields = new Map(home.fields.map(field => [field.key, field]));
  const published = home.portfolio ?? portfolioSeed.projects.map(project => ({
    slug: project.slug,
    templateSlug: project.slug,
    fields: project.fields.map(field => fields.get(field.key) ?? field),
  }));
  return published.some(project => project.slug === preview.slug)
    ? published.map(project => project.slug === preview.slug ? preview : project)
    : [...published, preview];
}

export const getPage = cache(async (requestedPath: string, draftId?: number, revisionId?: number): Promise<SitePage | null> => {
  const path = sitePath(requestedPath);
  if (!path) return null;
  const endpoint = wordpressGraphql();
  const workRoute = path === workRoot || isWorkProject(path);
  if (!endpoint) {
    if (draftId !== undefined) return null;
    if (workRoute) return fallbackWorkPage(path, await getPage("/"));
    const page = fixture.pages.find((entry) => sitePath(entry.path) === path);
    if (page) return { ...page, path, databaseId: 0, portfolio: path === "/" ? portfolioSeed.projects : undefined };
    const index = aboutRoutes.findIndex(route => route.path === path);
    if (index === -1) return null;
    const fields = fixture.pages.find(entry => entry.sourceKey === "index")?.fields.filter(
      field => field.section === `about · slide ${index + 1}` && field.type !== "image",
    ) ?? [];
    return { ...aboutRoutes[index], databaseId: 0, sourceKey: "standard", fields: [],
      description: fields[2]?.value ?? "" };
  }

  if (draftId === undefined) {
    const page = await readPublishedPage(endpoint.href, path);
    return page ?? (workRoute ? fallbackWorkPage(path, await getPage("/")) : null);
  }
  const page = await readPage(endpoint.href, path, draftId, revisionId);
  return page?.databaseId === draftId ? page : null;
});

export async function getRoutes(): Promise<SiteRoute[]> {
  const endpoint = wordpressGraphql();
  const routes = endpoint ? await readRoutes(endpoint.href) : fixture.pages.flatMap(({ path }) => {
    const normalized = sitePath(path);
    return normalized ? [{ path: normalized }] : [];
  });
  const home = await getPage("/");
  if (!home) return routes;
  const projectPaths = (home.portfolio ?? portfolioSeed.projects).map(project => workPath(project.slug));
  const discovered = new Map(routes.map(route => [route.path, route]));
  for (const path of [workRoot, ...projectPaths]) {
    if (path && !discovered.has(path)) discovered.set(path, { path });
  }
  return [...discovered.values()];
}

export async function getRedirect(requestedPath: string): Promise<string | null> {
  const path = sitePath(requestedPath);
  const endpoint = wordpressGraphql();
  return path && endpoint ? readRedirect(endpoint.href, path) : null;
}
