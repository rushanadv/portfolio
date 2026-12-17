"use client";

import { useEffect, useRef } from "react";
import type { Project } from "@/content/site";
import { drawProjectPosterCanvas } from "@/lib/v4/projectPoster";

export function ProjectPoster({
  project,
  index,
  total,
}: {
  project: Project;
  index: number;
  total: number;
}) {
  const frame = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = frame.current;
    const canvas = document.createElement("canvas");
    let active = true;
    let url: string | undefined;

    function draw() {
      if (!element || !active) return;
      drawProjectPosterCanvas(canvas, project, index, total);
      canvas.toBlob(
        (blob) => {
          if (!blob || !active || !element) return;
          url = URL.createObjectURL(blob);
          const poster = new Image();
          poster.src = url;
          void poster.decode().then(
            () => {
              if (!active) return;
              element.style.setProperty(
                "--project-poster",
                `url("${poster.src}")`,
              );
              element.dataset.posterReady = "";
            },
            () => {},
          );
        },
        "image/webp",
        0.92,
      );
    }

    void document.fonts.ready.then(draw);
    return () => {
      active = false;
      element?.style.removeProperty("--project-poster");
      element?.removeAttribute("data-poster-ready");
      if (url) URL.revokeObjectURL(url);
    };
  }, [project, index, total]);

  return (
    <span ref={frame} className="v4-project-poster" aria-hidden="true">
      <span>{project.title}</span>
    </span>
  );
}
