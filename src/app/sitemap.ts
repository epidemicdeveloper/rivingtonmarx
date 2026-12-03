import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { isIndexable, siteOrigin } from "@/lib/wordpress/config";
import { getPage, getRoutes } from "@/lib/wordpress/content";
import { getPageMetadata } from "@/lib/wordpress/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!isIndexable()) return [];
  const entries: MetadataRoute.Sitemap = [];
  const routes = await getRoutes();
  for (let offset = 0; offset < routes.length; offset += 8) {
    const batch = await Promise.all(routes.slice(offset, offset + 8).map(async (route) => {
      const page = await getPage(route.path);
      if (!page) return null;
      const { robots, alternates } = await getPageMetadata(page);
      const url = new URL(route.path, siteOrigin());
      const canonical = alternates?.canonical;
      if (
        typeof robots === "object" && robots?.index === false ||
        !(canonical instanceof URL) ||
        canonical.pathname.replace(/\/$/, "") !== url.pathname.replace(/\/$/, "") ||
        canonical.search
      ) return null;
      return { url: canonical.href, lastModified: route.modifiedAt };
    }));
    for (const entry of batch) if (entry) entries.push(entry);
  }
  return entries;
}
