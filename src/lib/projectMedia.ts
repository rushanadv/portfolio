import { site, type Project } from "@/content/site";

export function projectCover(project: Project, index: number) {
  return project.coverImage || `/img/projects/channel-${(index % 4) + 1}.webp`;
}

export const featuredProjects = site.projects
  .filter(({ featured }) => featured)
  .slice(0, 3);
