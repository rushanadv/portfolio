"use client";

import Link from "next/link";
import { RevealTitle } from "./RevealTitle";
import { switchChannel } from "./InterfacePolish";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { site, type Project } from "@/content/site";
import { featuredProjects, projectCover } from "@/lib/projectMedia";
import { openArchive } from "@/lib/archiveTransition";
import { startProjectTransfer } from "@/lib/projectTransfer";
import { themes } from "@/lib/themes";
import { portraitTransition } from "@/lib/portraitTransition";
import { workSignal } from "@/lib/workSignal";

function ProjectChannel({
  project,
  index,
}: {
  project: Project;
  index: number;
}) {
  const cover = useRef<HTMLImageElement>(null);
  const router = useRouter();
  const [preview, setPreview] = useState(false);
  const hold = (active: boolean) => {
    if (active) {
      workSignal.held = index;
      if (!document.documentElement.hasAttribute("data-work-webgl"))
        setPreview(true);
    } else {
      if (workSignal.held === index) workSignal.held = -1;
      setPreview(false);
    }
  };

  return (
    <article
      className="project-channel"
      aria-labelledby={`channel-${project.slug}`}
    >
      <div
        data-scroll-pin
        className="work-channel"
        style={
          {
            "--project-ink": themes[project.accentTheme].phosphor,
          } as React.CSSProperties
        }
      >
        <div
          className="work-media"
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") workSignal.hovered = index;
          }}
          onPointerMove={(event) => {
            if (!portraitTransition.enabled || event.pointerType !== "mouse")
              return;
            const rect = event.currentTarget.getBoundingClientRect();
            workSignal.tiltX =
              ((event.clientY - rect.top) / rect.height - 0.5) * -12;
            workSignal.tiltY =
              ((event.clientX - rect.left) / rect.width - 0.5) * 14;
            event.currentTarget.style.setProperty(
              "--cover-x",
              `${workSignal.tiltX}deg`,
            );
            event.currentTarget.style.setProperty(
              "--cover-y",
              `${workSignal.tiltY}deg`,
            );
          }}
          onPointerLeave={(event) => {
            event.currentTarget.style.removeProperty("--cover-x");
            event.currentTarget.style.removeProperty("--cover-y");
            if (workSignal.hovered === index) {
              workSignal.hovered = -1;
              workSignal.tiltX = 0;
              workSignal.tiltY = 0;
            }
          }}
        >
          {/* The same media is sampled by the canvas and used as the HTML fallback. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={cover}
            src={projectCover(project, index)}
            alt={project.coverAlt || ""}
            width={1000}
            height={680}
            loading="lazy"
          />
          {preview && project.previewVideo && (
            <video
              className="work-fallback-preview"
              src={project.previewVideo}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
            />
          )}
          {project.previewVideo && (
            <button
              type="button"
              className="work-hold"
              aria-label={`Hold to preview ${project.title}`}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                hold(true);
              }}
              onPointerUp={() => hold(false)}
              onPointerCancel={() => hold(false)}
              onLostPointerCapture={() => hold(false)}
              onBlur={() => hold(false)}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  event.preventDefault();
                  hold(true);
                }
              }}
              onKeyUp={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  event.preventDefault();
                  hold(false);
                }
              }}
            >
              [ HOLD TO PREVIEW ]
            </button>
          )}
        </div>
        <div className="work-overlay">
          <span
            className="work-number"
            aria-label={`Project ${index + 1} of ${featuredProjects.length}`}
          >
            {String(index + 1).padStart(2, "0")}
            <small>/{String(featuredProjects.length).padStart(2, "0")}</small>
          </span>
          <RevealTitle as="h3" id={`channel-${project.slug}`}>
            {project.title}
          </RevealTitle>
          <p>
            {project.year} / {project.role}
          </p>
          <ul className="work-tags" aria-label="Project stack">
            {project.stack.map((tag) => (
              <li key={tag}>[ {tag} ]</li>
            ))}
          </ul>
          <Link
            className="read-link work-case"
            href={`/work/${project.slug}`}
            aria-label={`View case for ${project.title}`}
            scroll={false}
            onNavigate={(event) => {
              switchChannel();
              if (
                !cover.current ||
                matchMedia("(prefers-reduced-motion: reduce)").matches
              ) {
                window.scrollTo(0, 0);
                return;
              }
              event.preventDefault();
              startProjectTransfer(project.slug, cover.current, () =>
                router.push(`/work/${project.slug}`, { scroll: false }),
              );
            }}
          >
            VIEW CASE <span aria-hidden="true">›</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function Work() {
  const router = useRouter();
  return (
    <section
      id="work"
      tabIndex={-1}
      className="scroll-work"
      aria-labelledby="work-title"
    >
      <h2 id="work-title" className="sr-only">
        Work
      </h2>
      {featuredProjects.map((project, index) => (
        <ProjectChannel project={project} index={index} key={project.slug} />
      ))}
      <Link
        href="/work"
        className="archive-cta"
        onNavigate={(event) => {
          if (openArchive(document.querySelector(".archive-cta"))) {
            event.preventDefault();
            window.setTimeout(() => router.push("/work"), 315);
          }
        }}
      >
        <span className="archive-cta-label">ENTER THE ARCHIVE</span>
        <i aria-hidden="true">→</i>
        <small>
          {String(site.projects.length).padStart(2, "0")} SIGNALS ON FILE
        </small>
      </Link>
    </section>
  );
}
