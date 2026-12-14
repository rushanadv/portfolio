"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Flip } from "gsap/Flip";
import { gsap } from "@/lib/gsap";
import { site } from "@/content/site";
import { projectCover } from "@/lib/projectMedia";
import { setAudioMotion } from "@/lib/audio";
import { getGpuTier } from "@/lib/gpuTier";
import { SignalControls } from "./SignalControls";
import { switchChannel } from "./InterfacePolish";
import { useSiteStore } from "@/store/useSiteStore";

const Preview = dynamic(() => import("./ArchiveAsciiPreview"), { ssr: false });
const allTags = [
  ...new Set(site.projects.flatMap(({ stack }) => stack)),
].sort();
const alphabet = "0123[]#%░▒";
const motionAllowed = () =>
  !matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches &&
  !useSiteStore.getState().noFlash;

export function WorkArchive() {
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [rich, setRich] = useState(false);
  const root = useRef<HTMLElement>(null);
  const float = useRef<HTMLDivElement>(null);
  const before = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const noFlash = useSiteStore((s) => s.noFlash);
  const preview =
    active === null
      ? null
      : (site.projects[active].previewImage ??
        projectCover(site.projects[active], active));

  useEffect(() => {
    let live = true;
    void getGpuTier().then((tier) => {
      if (live) setRich(tier === "high" || tier === "mid");
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let previous = window.scrollY;
    const tick = (_: number, dt: number) => {
      const y = window.scrollY;
      setAudioMotion(
        Math.min(1, Math.abs(y - previous) / Math.max(dt, 1) / 1.5),
      );
      previous = y;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  useLayoutEffect(() => {
    if (!rich || noFlash || !motionAllowed()) return;
    const context = gsap.context(() => {
      const rows = Array.from(
        root.current?.querySelectorAll<HTMLElement>(".archive-row") ?? [],
      );
      gsap.from(rows, {
        y: 65,
        opacity: 0,
        stagger: 0.07,
        duration: 0.65,
        ease: "expo.out",
        clearProps: "transform,opacity",
      });
      rows.forEach((row, i) => {
        const node = row.querySelector<HTMLElement>(".archive-title");
        if (!node) return;
        const title = node.textContent ?? "";
        const state = { amount: 0 };
        gsap.to(state, {
          amount: 1,
          duration: 0.32,
          delay: i * 0.065,
          onUpdate: () => {
            node.textContent = Array.from(title, (letter, j) =>
              letter === " " || j <= state.amount * title.length
                ? letter
                : alphabet[
                    (j + Math.floor(state.amount * 31)) % alphabet.length
                  ],
            ).join("");
          },
          onComplete: () => {
            node.textContent = title;
          },
        });
      });
    }, root);
    return () => context.revert();
  }, [rich, noFlash]);

  useLayoutEffect(() => {
    if (!before.current) return;
    const animation = Flip.from(before.current, {
      duration: 0.42,
      ease: "power3.inOut",
      absolute: true,
      onEnter: (items) => {
        gsap.fromTo(
          items,
          { opacity: 0 },
          { opacity: 1, duration: 0.26, clearProps: "opacity" },
        );
      },
    });
    before.current = null;
    return () => {
      animation.progress(1);
      animation.kill();
    };
  }, [filter]);

  return (
    <main className="archive-page" ref={root}>
      <header className="archive-bar">
        <Link href="/#work" onNavigate={switchChannel}>
          ← SIGNAL
        </Link>
        <SignalControls />
      </header>
      <h1>Work archive</h1>
      <div className="archive-filters" aria-label="Filter projects">
        {["", ...allTags].map((tag) => (
          <button
            type="button"
            aria-pressed={filter === tag}
            key={tag}
            onClick={() => {
              if (filter === tag) return;
              if (rich && motionAllowed()) {
                gsap.registerPlugin(Flip);
                before.current = Flip.getState(
                  root.current?.querySelectorAll(".archive-row") ?? [],
                );
              }
              setActive(null);
              setFilter(tag);
            }}
          >
            {tag || "All"}
          </button>
        ))}
      </div>
      <ul
        className="archive-list"
        data-previewing={active !== null}
        onPointerLeave={() => setActive(null)}
        onPointerMove={(event) => {
          if (
            !float.current ||
            !motionAllowed() ||
            event.pointerType !== "mouse"
          )
            return;
          const x = Math.min(
            innerWidth - Math.min(390, innerWidth * 0.32) - 16,
            event.clientX + 28,
          );
          const y = Math.min(
            innerHeight - 245,
            Math.max(12, event.clientY - 110),
          );
          float.current.style.setProperty("--px", `${x}px`);
          float.current.style.setProperty("--py", `${y}px`);
          float.current.style.setProperty(
            "--rx",
            `${(event.clientY / innerHeight - 0.5) * -23}deg`,
          );
          float.current.style.setProperty(
            "--ry",
            `${(event.clientX / innerWidth - 0.5) * 26}deg`,
          );
        }}
      >
        {site.projects
          .map((project, i) => ({ project, i }))
          .filter(({ project }) => !filter || project.stack.includes(filter))
          .map(({ project, i }) => (
            <li
              className="archive-row"
              data-flip-id={project.slug}
              data-active={active === i}
              key={project.slug}
            >
              <Link
                href={`/work/${project.slug}`}
                onNavigate={switchChannel}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && rich && motionAllowed())
                    setActive(i);
                }}
              >
                <span className="archive-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="archive-title" aria-hidden="true">
                  {project.title}
                </span>
                <span className="sr-only">{project.title}</span>
                <span>{project.role}</span>
                <span>{project.year}</span>
                <span>{project.stack.join(" · ")}</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
      </ul>
      <div
        ref={float}
        className="archive-float"
        aria-hidden="true"
        hidden={!preview || !rich || noFlash}
      >
        {preview && rich && !noFlash && <Preview key={preview} src={preview} />}
      </div>
    </main>
  );
}
