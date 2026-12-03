const DEFAULT_SITE_ORIGIN = "https://rivingtonmarx.com";
const DEFAULT_WORDPRESS_ORIGIN = "https://rivingtonmadev.wpenginepowered.com";

export function siteOrigin(): string {
  const url = configuredUrl(process.env.SITE_ORIGIN || DEFAULT_SITE_ORIGIN, "SITE_ORIGIN");
  if (!url || url.pathname !== "/" || url.search) {
    throw new Error("SITE_ORIGIN must be the public frontend origin.");
  }
  return url.origin;
}

export function configuredUrl(value: string | undefined, name: string): URL | undefined {
  if (!value) return undefined;
  const invalid = () => new Error(`${name} must be HTTPS or a loopback development URL.`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.hash) {
    throw invalid();
  }
  return url;
}

export function wordpressGraphql(): URL | undefined {
  if (process.env.SITE_CONTENT_MODE === "demo") return undefined;
  return configuredUrl(process.env.WORDPRESS_GRAPHQL_URL, "WORDPRESS_GRAPHQL_URL")
    ?? new URL("/graphql", DEFAULT_WORDPRESS_ORIGIN);
}

export function wordpressRest(): URL | undefined {
  const graphql = wordpressGraphql();
  if (!graphql) return undefined;
  const defaultRest = graphql.origin === DEFAULT_WORDPRESS_ORIGIN
    ? new URL("/wp-json/", DEFAULT_WORDPRESS_ORIGIN)
    : undefined;
  const url = configuredUrl(process.env.WORDPRESS_REST_URL, "WORDPRESS_REST_URL") ?? defaultRest;
  if (!url) return undefined;
  if (url.search) throw new Error("WORDPRESS_REST_URL must be a REST base URL.");
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

export function wordpressAuthorization(): string {
  const username = process.env.WORDPRESS_APP_USERNAME;
  const password = process.env.WORDPRESS_APP_PASSWORD;
  if (!username || !password) throw new Error("WordPress preview credentials are unavailable.");
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

export function isIndexable(): boolean {
  return (
    process.env.SITE_INDEXABLE === "true" &&
    Boolean(process.env.SITE_ORIGIN) &&
    Boolean(wordpressRest())
  );
}
