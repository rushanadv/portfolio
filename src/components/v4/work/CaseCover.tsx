import Image from "next/image";
import type { Project } from "@/content/site";
import { getProjectMedia } from "@/lib/v4/projectMedia";
import { ProjectPoster } from "./ProjectPoster";

export function CaseCover({
  project,
  index,
  total,
}: {
  project: Project;
  index: number;
  total: number;
}) {
  const media = getProjectMedia(project);
  return (
    <div className="v4-case-cover">
      {media ? (
        <Image
          className="v4-case-cover-image"
          src={media.src}
          alt={media.alt}
          fill
          priority
          unoptimized
        />
      ) : (
        <ProjectPoster project={project} index={index} total={total} />
      )}
    </div>
  );
}
