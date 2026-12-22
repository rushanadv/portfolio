import { site, type Project } from "@/content/site";
import { siteOrigin } from "./siteUrl";

const at = (path: string) => new URL(path, siteOrigin).href;
const person = { "@id": at("/#person") };

/** Tells search engines whose site this is, and which profiles are the same person. */
export const homeData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": at("/#website"),
      url: at("/"),
      name: site.name,
      alternateName: site.otherNames,
      description: site.description,
      inLanguage: "en",
      publisher: person,
    },
    {
      "@type": "ProfilePage",
      "@id": at("/#page"),
      url: at("/"),
      name: site.name,
      isPartOf: { "@id": at("/#website") },
      mainEntity: person,
    },
    {
      "@type": "Person",
      ...person,
      name: site.name,
      givenName: "Rushan",
      familyName: "Advani",
      alternateName: site.otherNames,
      jobTitle: site.role,
      description: site.description,
      url: at("/"),
      image: at(site.portrait),
      knowsAbout: ["Java", "Python", "Spring Boot", "Robotics"],
      sameAs: [site.github, site.linkedin],
    },
  ],
};

export const projectData = (project: Project) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CreativeWork",
      name: project.title,
      description: project.summary,
      url: at(`/work/${project.slug}`),
      image: at(project.coverImage),
      creator: { "@type": "Person", ...person, name: site.name, url: at("/") },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        [site.name, "/"],
        ["All work", "/work"],
        [project.title, `/work/${project.slug}`],
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: at(path),
      })),
    },
  ],
});
