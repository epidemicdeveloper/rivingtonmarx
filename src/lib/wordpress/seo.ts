import "server-only";

import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { cache } from "react";

import { isIndexable, siteOrigin, wordpressAuthorization, wordpressRest } from "./config";
import type { SitePage } from "./content";
import {
  CONTENT_REVALIDATE_AFTER,
  CONTENT_TAG,
  fetchWordPressJson,
  record,
  WordPressRequestError,
} from "./transport";

interface SeoDocument {
  values: Record<string, string>;
  schema: unknown[];
  wordpressPermalink?: string;
}

function extractText(markup: string): string {
  const read = (node: DefaultTreeAdapterMap["node"]): string => {
    if (node.nodeName === "#text") return (node as DefaultTreeAdapterMap["textNode"]).value;
    if ("childNodes" in node) return node.childNodes.map(read).join("");
    return "";
  };
  return read(parseFragment(markup)).trim();
}

function normalizeSeo(data: unknown): SeoDocument | null {
  const payload = record(data);
  const structured = record(payload?.aioseo_head_json);
  const raw = typeof payload?.aioseo_head === "string" ? payload.aioseo_head : "";
  if (!structured && !raw) return null;

  const values: Record<string, string> = Object.create(null);
  const schema: unknown[] = [];

  for (const [key, value] of Object.entries(structured ?? {})) {
    const name = key === "canonical_url" ? "canonical" : key.replace(/^(og|twitter)_/, "$1:");
    if (typeof value === "string" || typeof value === "number") values[name] = String(value);
    if (key === "robots" && Array.isArray(value)) {
      values.robots = value.filter((item): item is string => typeof item === "string").join(",");
    }
  }
  if (record(structured?.schema) || Array.isArray(structured?.schema)) schema.push(structured?.schema);
  const useHtmlSchema = schema.length === 0;

  // The vendor's JSON representation can vary by version. The documented
  // HTML representation provides a fallback, parsed as data and never rendered.
  for (const node of parseFragment(raw.slice(0, 262_144)).childNodes) {
    if (!("tagName" in node) || !("attrs" in node)) continue;
    const attributes = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
    const text = () => node.childNodes.flatMap((child) =>
      "value" in child && child.nodeName === "#text" ? [String(child.value)] : []).join("");
    if (node.tagName === "title" && !values.title) values.title = text();
    if (node.tagName === "meta" && (attributes.name || attributes.property) && attributes.content) {
      const key = attributes.name || attributes.property;
      if (!values[key]) values[key] = attributes.content;
    }
    if (node.tagName === "link" && attributes.rel === "canonical" && attributes.href && !values.canonical) {
      values.canonical = attributes.href;
    }
    if (useHtmlSchema && node.tagName === "script" && attributes.type === "application/ld+json") {
      try {
        schema.push(JSON.parse(text()));
      } catch {
        // A malformed publisher field must never become executable markup.
      }
    }
  }

  return {
    values,
    schema,
    wordpressPermalink: typeof payload?.link === "string" ? payload.link : undefined,
  };
}

async function fetchSeo(base: string, collection: string, pageId: number, draft: boolean): Promise<SeoDocument | null> {
  const endpoint = new URL(`wp/v2/${collection}/${pageId}`, base);
  // AIOSEO sets its WordPress query context from the scoped REST fields.
  endpoint.searchParams.set("_fields", "id,type,link,aioseo_head_json,aioseo_head");
  if (draft) endpoint.searchParams.set("context", "edit");
  try {
    return normalizeSeo(await fetchWordPressJson(endpoint, {
      headers: {
        accept: "application/json",
        ...(draft ? { authorization: wordpressAuthorization() } : {}),
      },
    }));
  } catch (error) {
    if (error instanceof WordPressRequestError && error.status === 404) return null;
    throw error;
  }
}

const readPublishedSeo = unstable_cache(
  (base: string, collection: string, pageId: number) => fetchSeo(base, collection, pageId, false),
  ["rivington-aioseo-v1"],
  { tags: [CONTENT_TAG], revalidate: CONTENT_REVALIDATE_AFTER },
);

const readSeo = cache(async (pageId: number, sourceKey: string, draft: boolean) => {
  const endpoint = wordpressRest();
  if (!endpoint || !pageId) return { seo: null, unavailable: false };
  const collection = sourceKey === "portfolio" ? "portfolio" : "pages";
  try {
    const seo = draft ? await fetchSeo(endpoint.href, collection, pageId, true)
      : await readPublishedSeo(endpoint.href, collection, pageId);
    return { seo, unavailable: !seo && sourceKey !== "work" };
  } catch {
    console.error("WordPress SEO metadata is temporarily unavailable.");
    return { seo: null, unavailable: true };
  }
});

function httpUrl(value: string | undefined, base: string): URL | null {
  if (!value) return null;
  try {
    const parsed = new URL(value, base);
    return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed : null;
  } catch {
    return null;
  }
}

const pathWithoutSlash = (url: URL) => url.pathname.replace(/\/$/, "") || "/";

function canonicalUrl(page: SitePage, seo: SeoDocument | null): URL {
  const frontend = siteOrigin();
  const current = new URL(page.path, frontend);
  const backend = wordpressRest()?.origin;
  const candidate = httpUrl(seo?.values.canonical, backend ?? frontend);
  if (!candidate) return current;
  candidate.hash = "";
  if (candidate.origin === frontend) return candidate;
  if (candidate.origin !== backend) return current;

  const link = httpUrl(seo?.wordpressPermalink, backend);
  if (link && pathWithoutSlash(link) === pathWithoutSlash(candidate) && link.search === candidate.search) return current;
  if (candidate.search || !seo?.wordpressPermalink) return current;
  const rewritten = new URL(frontend);
  rewritten.pathname = candidate.pathname;
  return rewritten;
}

function robotsDirective(value: string | undefined): Record<string, string | true> {
  return Object.fromEntries((value ?? "").toLowerCase().split(",").flatMap((directive) => {
    const [key, ...rest] = directive.trim().split(":");
    return key ? [[key, rest.length ? rest.join(":").trim() : true]] : [];
  }));
}

export async function getPageMetadata(page: SitePage, draft = false): Promise<Metadata> {
  const { seo, unavailable } = await readSeo(page.databaseId, page.sourceKey, draft);
  const values = seo?.values ?? {};
  const workSeo = new Map(page.sourceKey === "work" ? page.fields.map(field => [field.key, field]) : []);
  const seoTitle = values.title || workSeo.get("seo_title")?.value;
  const seoDescription = values.description || workSeo.get("seo_description")?.value;
  const title = seoTitle ? extractText(seoTitle) : page.title;
  const aboutIntro = /^about-[0-4]$/.test(page.sourceKey) ? page.fields[2]?.value : undefined;
  const description = extractText(seoDescription || page.description || aboutIntro || "");
  const canonical = canonicalUrl(page, seo);
  const directives = robotsDirective(values.robots);
  const blockIndexing = draft || unavailable || !isIndexable();
  const mediaOrigin = wordpressRest()?.origin ?? siteOrigin();
  const aioseoImage = httpUrl(values["og:image"] || values["og:image:secure_url"], mediaOrigin);
  const workImage = workSeo.get("seo_image");
  const image = aioseoImage ?? httpUrl(workImage?.value, mediaOrigin);
  const imageWidth = aioseoImage ? Number(values["og:image:width"]) || undefined : workImage?.width ?? undefined;
  const imageHeight = aioseoImage ? Number(values["og:image:height"]) || undefined : workImage?.height ?? undefined;
  const twitterImage = httpUrl(values["twitter:image"], mediaOrigin);
  const previewSize = directives["max-image-preview"];
  const maxSnippet = Number(directives["max-snippet"]);
  const maxVideo = Number(directives["max-video-preview"]);

  return {
    title,
    description,
    alternates: { canonical },
    robots: {
      index: !blockIndexing && !directives.noindex && !directives.none,
      follow: !blockIndexing && !directives.nofollow && !directives.none,
      noarchive: blockIndexing || Boolean(directives.noarchive),
      noimageindex: Boolean(directives.noimageindex),
      nosnippet: Boolean(directives.nosnippet),
      ...(typeof directives["unavailable_after"] === "string" ? { unavailable_after: directives["unavailable_after"] } : {}),
      ...(typeof directives["max-snippet"] === "string" && Number.isFinite(maxSnippet) ? { "max-snippet": maxSnippet } : {}),
      ...(typeof directives["max-video-preview"] === "string" && Number.isFinite(maxVideo) ? { "max-video-preview": maxVideo } : {}),
      ...(previewSize === "none" || previewSize === "standard" || previewSize === "large"
        ? { "max-image-preview": previewSize } : {}),
    },
    openGraph: {
      type: values["og:type"] === "article" ? "article" : "website",
      url: canonical,
      title: values["og:title"] ? extractText(values["og:title"]) : title,
      description: values["og:description"] ? extractText(values["og:description"]) : description,
      siteName: values["og:site_name"] ? extractText(values["og:site_name"]) : "Rivington Marx Interiors",
      locale: values["og:locale"],
      images: image ? [{ url: image, alt: aioseoImage ? values["og:image:alt"] : workImage?.alt ?? undefined,
        width: imageWidth, height: imageHeight }] : undefined,
    },
    twitter: {
      card: values["twitter:card"] === "summary_large_image" || (!values["twitter:card"] && image)
        ? "summary_large_image" : "summary",
      title: values["twitter:title"] ? extractText(values["twitter:title"]) : title,
      description: values["twitter:description"] ? extractText(values["twitter:description"]) : description,
      site: values["twitter:site"],
      creator: values["twitter:creator"],
      images: twitterImage ? [twitterImage] : image ? [image] : undefined,
    },
  };
}

function frontendSchema(value: unknown, link: URL | null, canonical: URL, depth = 0): unknown {
  if (depth > 30) return null;
  if (typeof value === "string") {
    if (!link || !/^https?:\/\//i.test(value)) return value;
    const url = httpUrl(value, link.origin);
    if (!url || url.origin !== link.origin || /\/(?:wp-content|wp-includes|wp-json)\//.test(url.pathname)) return value;
    if (pathWithoutSlash(url) === pathWithoutSlash(link) && url.search === link.search) {
      return new URL(url.hash || canonical.href, canonical).href;
    }
    const rewritten = new URL(canonical.origin);
    rewritten.pathname = url.pathname;
    rewritten.search = url.search;
    rewritten.hash = url.hash;
    return rewritten.href;
  }
  if (Array.isArray(value)) return value.map((item) => frontendSchema(item, link, canonical, depth + 1));
  const object = record(value);
  if (!object) return value;
  return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, frontendSchema(item, link, canonical, depth + 1)]));
}

export async function getPageSchema(page: SitePage, draft = false): Promise<string | null> {
  if (draft) return null;
  const { seo } = await readSeo(page.databaseId, page.sourceKey, false);
  if (!seo?.schema.length) return null;
  const canonical = canonicalUrl(page, seo);
  const link = httpUrl(seo.wordpressPermalink, wordpressRest()?.origin ?? siteOrigin());
  const value = frontendSchema(seo.schema.length === 1 ? seo.schema[0] : seo.schema, link, canonical);
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
