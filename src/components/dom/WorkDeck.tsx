"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { featuredProjects, projectCover } from "@/lib/projectMedia";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { playChannelCue } from "@/lib/audio";
import { useSiteStore } from "@/store/useSiteStore";
import { themes } from "@/lib/themes";
import styles from "./workDeck.module.css";

const AsciiPreview = dynamic(() => import("./ArchiveAsciiPreview"), {
  ssr: false,
});
const desktop =
  "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function WorkDeck() {
  const section = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const links = useRef<Array<HTMLAnchorElement | null>>([]);
  const active = useRef(0);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [effects, setEffects] = useState(false);
  const phase = useSiteStore((state) => state.introState);
  const noFlash = useSiteStore((state) => state.noFlash);
  const project = featuredProjects[index];

  const tune = useCallback((next: number) => {
    if (next === active.current) return;
    active.current = next;
    setIndex(next);
    playChannelCue();
  }, []);

  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = section.current;
    const pinned = panel.current;
    if (!node || !pinned || phase !== "live") return;
    registerScrollTrigger();
    // Rich media follows the homepage renderer's tier without probing the GPU again.
    const tier = new MutationObserver(updateEffects);
    function updateEffects() {
      setEffects(
        !noFlash &&
          matchMedia(desktop).matches &&
          Boolean(
            document
              .querySelector('canvas[data-ascii-quality="full"]')
              ?.closest('[data-gpu-tier="high"]'),
          ),
      );
    }
    const watch = new MutationObserver(() => {
      const canvas = document.querySelector(".scene canvas");
      if (!canvas) return;
      watch.disconnect();
      tier.observe(canvas, {
        attributes: true,
        attributeFilter: ["data-ascii-quality"],
      });
      updateEffects();
    });
    watch.observe(document.body, { childList: true, subtree: true });
    updateEffects();
    const media = gsap.matchMedia();
    media.add(desktop, () => {
      updateEffects();
      const playhead = { value: 0 };
      let previous = -1;
      const tween = gsap.to(playhead, {
        value: 1,
        ease: "none",
        onUpdate() {
          const channel = Math.min(
            featuredProjects.length - 1,
            Math.floor(playhead.value * featuredProjects.length),
          );
          if (channel !== previous) {
            previous = channel;
            tune(channel);
          }
        },
        scrollTrigger: {
          trigger: node,
          pin: pinned,
          start: "top top",
          end: "+=50%",
          scrub: 1.2,
          anticipatePin: 1,
        },
      });
      return () => {
        tween.scrollTrigger?.kill();
      };
    });
    return () => {
      watch.disconnect();
      tier.disconnect();
      media.revert();
    };
  }, [noFlash, phase, tune]);

  if (!project) return null;
  const cover = projectCover(project, index);
  return (
    <section
      id="work"
      ref={section}
      tabIndex={-1}
      className={styles.section}
      aria-labelledby="work-title"
    >
      <div
        ref={panel}
        className={styles.deck}
        style={
          {
            "--channel-accent": themes[project.accentTheme].phosphor,
          } as React.CSSProperties
        }
      >
        <h2 id="work-title">Work</h2>
        <div className={styles.grid}>
          <ol className={styles.channels} aria-label="Featured channels">
            {featuredProjects.map((entry, i) => (
              <li key={entry.slug}>
                <Link
                  href={`/work/${entry.slug}`}
                  aria-current={i === index ? "true" : undefined}
                  ref={(node) => {
                    links.current[i] = node;
                  }}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") tune(i);
                  }}
                  onFocus={() => tune(i)}
                  onClick={() => tune(i)}
                  onKeyDown={(event) => {
                    const offsets: Record<string, number> = {
                      ArrowUp: -1,
                      ArrowLeft: -1,
                      ArrowDown: 1,
                      ArrowRight: 1,
                    };
                    const offset = offsets[event.key];
                    if (!offset) return;
                    event.preventDefault();
                    links.current[
                      (i + offset + featuredProjects.length) %
                        featuredProjects.length
                    ]?.focus();
                  }}
                >
                  <span>CH.{String(i + 1).padStart(2, "0")}</span>
                  <strong>{entry.title}</strong>
                  <small>{entry.role}</small>
                  <span>
                    {entry.year} <b aria-hidden="true">↗</b>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <div className={styles.output}>
            <div className={styles.monitor}>
              <div key={project.slug} className={styles.picture}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover}
                  alt={project.coverAlt ?? ""}
                  width={1000}
                  height={680}
                  loading="lazy"
                />
                {visible && effects && (
                  <div className={styles.ascii} aria-hidden="true">
                    <PreviewBoundary>
                      <AsciiPreview src={cover} />
                    </PreviewBoundary>
                  </div>
                )}
                {effects && (
                  <div className={styles.static} aria-hidden="true" />
                )}
              </div>
            </div>
            <p className={styles.summary}>{project.summary}</p>
            <ul className={styles.tags} aria-label="Technology stack">
              {project.stack.map((tag) => (
                <li key={tag}>[ {tag} ]</li>
              ))}
            </ul>
            <div className={styles.actions}>
              {project.links.live && (
                <a href={project.links.live}>[ VISIT ↗ ]</a>
              )}
              <Link href={`/work/${project.slug}`}>[ CASE FILE ]</Link>
            </div>
          </div>
        </div>
        <ol className={styles.carousel} aria-label="Featured projects">
          {featuredProjects.map((entry, i) => (
            <li key={entry.slug}>
              <Link href={`/work/${entry.slug}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={projectCover(entry, i)}
                  alt={entry.coverAlt ?? ""}
                  width={1000}
                  height={680}
                  loading="lazy"
                />
                <strong>{entry.title}</strong>
                <p>{entry.summary}</p>
              </Link>
            </li>
          ))}
        </ol>
        <Link className={styles.archive} href="/work">
          + all projects <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
