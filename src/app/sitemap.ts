import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { siteOrigin } from "@/lib/siteUrl";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/", siteOrigin).href,
      changeFrequency: "monthly",
      priority: 1,
      images: [new URL(site.portrait, siteOrigin).href],
    },
    { url: new URL("/work", siteOrigin).href, priority: 0.9 },
    { url: new URL("/robot", siteOrigin).href, priority: 0.7 },
    ...site.projects.map(({ slug, coverImage }) => ({
      url: new URL(`/work/${slug}`, siteOrigin).href,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: [new URL(coverImage, siteOrigin).href],
    })),
  ];
}
