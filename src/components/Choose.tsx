"use client";

import { useState } from "react";
import { scenes, sceneIndex } from "@/content/scenes";
import { groups, site } from "@/content/site";
import { chooseKind } from "@/lib/stage";
import { Roll } from "./Roll";

/** Three ways into the work. Pointing at one turns the characters into its object. */
export function Choose() {
  const [active, setActive] = useState(groups[0].scene);
  const { ground, ink } = scenes[sceneIndex("choose")];
  const pick = (scene: string) => {
    setActive(scene);
    chooseKind(scene);
  };
  return (
    <section
      id="choose"
      className="choose"
      data-scene="choose"
      aria-labelledby="choose-title"
    >
      <div
        className="choose-stage"
        data-act="choose"
        style={
          { "--own-ground": ground, "--own-ink": ink } as React.CSSProperties
        }
        suppressHydrationWarning
      >
        <h2 id="choose-title">What do you want to see?</h2>
        <ul>
          {groups.map(({ title, scene, projects }) => (
            <li key={scene}>
              <a
                href={`#work-${projects[0].slug}`}
                data-active={scene === active || undefined}
                onPointerEnter={(event) =>
                  event.pointerType === "mouse" && pick(scene)
                }
                onPointerDown={() => pick(scene)}
                onFocus={() => pick(scene)}
              >
                <span className="choose-name">
                  <Roll>{title}</Roll>
                </span>
                <span className="choose-count">
                  {projects.length}
                  <span className="visually-hidden">
                    {projects.length === 1 ? " project" : " projects"}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p>Or keep scrolling to see all {site.projects.length}.</p>
      </div>
    </section>
  );
}
