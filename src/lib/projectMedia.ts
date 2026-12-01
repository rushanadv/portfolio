import type { Project } from "@/content/site";

export function projectCover(project: Project, index: number) {
  return project.coverImage || `/img/projects/channel-${(index % 4) + 1}.webp`;
}
