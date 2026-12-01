import type { MetadataRoute } from "next";
import { isIndexable, siteOrigin } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  return isIndexable
    ? {
        rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/ascii"] },
        sitemap: new URL("/sitemap.xml", siteOrigin).href,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
