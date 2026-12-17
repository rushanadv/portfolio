"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ProjectOrigin } from "@/content/site";
import { playTick } from "@/lib/v4/sound";
import { WorkList, type WorkRow } from "../WorkList";
import { TypeCover } from "./TypeCover";

export type ArchiveProject = WorkRow & {
  kind: ProjectOrigin["kind"] | "other";
  coverAlt: string;
};

const kinds = [
  ["all", "All"],
  ["startup", "Startup"],
  ["hackathon", "Hackathon"],
  ["event", "Event"],
  ["personal", "Personal"],
] as const;

type Kind = (typeof kinds)[number][0];
type View = "list" | "grid";

/** Every project, filterable by where it was made, as an index or a grid. */
export function Archive({ projects }: { projects: ArchiveProject[] }) {
  const [kind, setKind] = useState<Kind>("all");
  const [view, setView] = useState<View>("list");
  const shown = useMemo(
    () =>
      kind === "all"
        ? projects
        : projects.filter((project) => project.kind === kind),
    [kind, projects],
  );

  return (
    <>
      <div className="v4-archive-controls" data-reveal>
        <div className="v4-filters" role="group" aria-label="Filter by origin">
          {kinds.map(([id, label]) => {
            const count =
              id === "all"
                ? projects.length
                : projects.filter((project) => project.kind === id).length;
            return (
              <button
                key={id}
                type="button"
                className="v4-chip"
                aria-pressed={kind === id}
                disabled={count === 0}
                onClick={() => {
                  setKind(id);
                  playTick();
                }}
              >
                {label}
                <sup>{count}</sup>
              </button>
            );
          })}
        </div>
        <div className="v4-filters" role="group" aria-label="Layout">
          {(["list", "grid"] as const).map((id) => (
            <button
              key={id}
              type="button"
              className="v4-chip"
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                playTick();
              }}
            >
              {id === "list" ? "List" : "Grid"}
            </button>
          ))}
        </div>
      </div>
      <p className="v4-sr" aria-live="polite">
        {shown.length} {shown.length === 1 ? "project" : "projects"} shown
      </p>
      {view === "list" ? (
        <WorkList key={kind} projects={shown} />
      ) : (
        <ol className="v4-grid" key={kind}>
          {shown.map((project, i) => (
            <li key={project.slug} style={{ "--i": i } as React.CSSProperties}>
              <Link
                href={`/projects/${project.slug}`}
                data-cursor="View"
                onPointerEnter={playTick}
              >
                <span className="v4-grid-media">
                  {project.cover ? (
                    <Image
                      src={project.cover}
                      alt={project.coverAlt}
                      fill
                      sizes="(max-width: 900px) 100vw, 48vw"
                    />
                  ) : (
                    <TypeCover title={project.title} origin={project.origin} />
                  )}
                </span>
                <span className="v4-grid-caption">
                  <span className="v4-grid-title">{project.title}</span>
                  <span className="v4-label">
                    {project.origin} — {project.year}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
