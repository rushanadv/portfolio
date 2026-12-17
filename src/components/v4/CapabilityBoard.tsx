"use client";

import Link from "next/link";
import { useState } from "react";
import type { StackCategory, StackItem } from "@/content/site";
import { playTick } from "@/lib/v4/sound";
import { Line } from "./Reveal";

export type CapabilityGroup = {
  category: StackCategory;
  label: string;
  items: StackItem[];
};

export type CapabilityProject = {
  slug: string;
  title: string;
  stack: string[];
};

const levelTicks: Record<StackItem["level"], number> = {
  Learning: 1,
  "Working knowledge": 2,
  Advanced: 3,
};

export function CapabilityBoard({
  groups,
  projects,
}: {
  groups: CapabilityGroup[];
  projects?: CapabilityProject[];
}) {
  const [active, setActive] = useState<string | null>(null);
  const needle = active?.toLowerCase() ?? null;
  const matchCount =
    needle && projects
      ? projects.filter((p) =>
          p.stack.some((entry) => entry.toLowerCase() === needle),
        ).length
      : 0;

  return (
    <div
      className="v4-board-wrap"
      onPointerLeave={() => setActive(null)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setActive(null);
        }
      }}
    >
      <div className="v4-stack" data-reveal>
        {groups.map((group, i) => (
          <div key={group.category} className="v4-stack-group">
            <div className="v4-stack-head">
              <h3>
                <Line delay={i * 0.05}>{group.label}</Line>
              </h3>
            </div>
            <ul>
              {group.items.map((item) => {
                if (!projects)
                  return (
                    <li key={item.name} className="v4-stack-static">
                      <span>{item.name}</span>
                      <span className="v4-label">{item.level}</span>
                    </li>
                  );
                const ticks = levelTicks[item.level];
                const isSelected = active === item.name;
                return (
                  <li key={item.name}>
                    <button
                      type="button"
                      className="v4-stack-item"
                      data-active={isSelected || undefined}
                      aria-pressed={isSelected}
                      onPointerEnter={() => {
                        setActive(item.name);
                        playTick();
                      }}
                      onFocus={() => setActive(item.name)}
                      onClick={() => {
                        setActive((curr) =>
                          curr === item.name ? null : item.name,
                        );
                        playTick();
                      }}
                    >
                      <span className="v4-stack-name">{item.name}</span>
                      <span
                        className="v4-meter"
                        title={item.level}
                        aria-label={item.level}
                      >
                        {[1, 2, 3].map((step) => (
                          <i
                            key={step}
                            data-on={step <= ticks || undefined}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {projects && (
        <div className="v4-used-in" data-active={Boolean(needle) || undefined}>
          <span className="v4-label">
            {needle
              ? matchCount > 0
                ? `Used in (${matchCount})`
                : "Core foundation"
              : "Used in"}
          </span>
          <ul className="v4-used-list">
            {projects.map((project) => {
              const matched = needle
                ? project.stack.some((entry) => entry.toLowerCase() === needle)
                : false;
              return (
                <li
                  key={project.slug}
                  data-matched={matched || undefined}
                  data-dimmed={needle !== null && !matched ? "true" : undefined}
                >
                  <Link href={`/work/${project.slug}`} data-cursor="View">
                    {project.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
