import { site, type Project } from "@/content/site";
import { glyphCoverPath } from "./glyphCover";

export function projectCover(project: Project) {
  return project.coverImage || glyphCoverPath(project.slug);
}

export const featuredProjects = site.projects.filter(
  ({ featured }) => featured,
);
