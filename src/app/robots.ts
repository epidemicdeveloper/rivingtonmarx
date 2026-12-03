import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { isIndexable, siteOrigin } from "@/lib/wordpress/config";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", siteOrigin()).href,
  };
}
