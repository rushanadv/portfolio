import { statSync } from "node:fs";
import { join } from "node:path";
import type { Project } from "@/content/site";

export function findProjectPreview(project: Project) {
  if (project.previewImage) return project.previewImage;
  const filename = `${project.slug}-preview.webp`;
  if (
    statSync(join(process.cwd(), "public", "img", "projects", filename), {
      throwIfNoEntry: false,
    })?.isFile()
  ) {
    return `/img/projects/${filename}`;
  }
}
