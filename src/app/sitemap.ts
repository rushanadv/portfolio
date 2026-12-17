import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { chapterRoutes } from "@/lib/v4/store";
import { siteOrigin } from "@/lib/siteUrl";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/", siteOrigin).href,
      changeFrequency: "monthly",
      priority: 1,
    },
    ...(Object.values(chapterRoutes)
      .filter((route) => route !== "/")
      .map((route) => ({
        url: new URL(route, siteOrigin).href,
        changeFrequency: "monthly" as const,
        priority: 0.9,
      })) satisfies MetadataRoute.Sitemap),
    ...site.projects.map(({ slug }) => ({
      url: new URL(`/projects/${slug}`, siteOrigin).href,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
