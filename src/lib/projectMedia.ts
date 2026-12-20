import { site, type Project } from "@/content/site";

export function projectCover(project: Project) {
  return project.coverImage;
}

export const featuredProjects = site.projects.filter(
  ({ featured }) => featured,
);
