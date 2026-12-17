import { site, type Project } from "@/content/site";

export const showcaseProjects = [...site.projects].sort(
  (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
);

export function getProjectMedia(project: Project) {
  if (project.previewImage) {
    return {
      src: project.previewImage,
      alt: project.previewAlt ?? `${project.title} preview`,
    };
  }
  if (project.coverImage) {
    return {
      src: project.coverImage,
      alt: project.coverAlt ?? `${project.title} screenshot`,
    };
  }
  return null;
}
