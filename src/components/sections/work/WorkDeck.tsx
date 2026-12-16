"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Component,
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { site } from "@/content/site";
import { featuredProjects, projectCover } from "@/lib/projectMedia";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { playSound } from "@/lib/audio";
import { useSiteStore } from "@/store/useSiteStore";
import { themes } from "@/lib/themes";
import { OriginStamp } from "./OriginStamp";
import styles from "./workDeck.module.css";

const AsciiPreview = dynamic(() => import("./ArchiveAsciiPreview"), {
  ssr: false,
});
const desktop =
  "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

function MonitorPreview({
  src,
  alt,
  visible,
  effects,
}: {
  src: string;
  alt: string;
  visible: boolean;
  effects: boolean;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [choice, choose] = useState<"main" | "preview" | null>(null);
  const [ready, setReady] = useState(false);
  const showing = choice === "preview" && ready;

  useEffect(() => {
    const node = image.current;
    if (!node) return;
    let active = true;
    void node.decode().then(
      () => {
        if (active) setReady(true);
      },
      () => {
        if (active) setReady(false);
      },
    );
    return () => {
      active = false;
    };
  }, [src]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      choose((current) => current ?? "preview");
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <div
      className={styles.previewLayer}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") choose("preview");
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") choose("main");
      }}
    >
      {/* Keep the same loaded image in place for both directions of the fade. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={image}
        className={styles.previewImage}
        src={src}
        alt={alt}
        aria-hidden={!showing}
        data-showing={showing}
      />
      {effects && choice && ready && (
        <span
          key={choice}
          className={styles.previewSignal}
          aria-hidden="true"
        />
      )}
      <div
        className={styles.previewControls}
        role="group"
        aria-label="Monitor image"
      >
        {(["main", "preview"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={mode === "preview" ? showing : !showing}
            onClick={() => choose(mode)}
          >
            {mode}
          </button>
        ))}
      </div>
    </div>
  );
}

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
  const monitor = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const row = links.current[index]?.parentElement;
    const node = bar.current;
    if (!row || !node) return;
    const place = {
      y: row.offsetTop,
      height: row.offsetHeight,
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(node, place);
      return;
    }
    const animation = gsap.to(node, {
      ...place,
      duration: 0.55,
      ease: "expo.out",
    });
    return () => {
      animation.kill();
    };
  }, [index]);
  const [onAir, setOnAir] = useState(project?.title ?? "");

  // Scramble the on-air title into place whenever the channel changes.
  useEffect(() => {
    const target = featuredProjects[index]?.title ?? "";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOnAir(target);
      return;
    }
    const glyphs = "01#%/░+{}";
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setOnAir(
        [...target]
          .map((char, i) =>
            i < step * 0.8 || char === " "
              ? char
              : glyphs[(i * 7 + step * 3) % glyphs.length],
          )
          .join(""),
      );
      if (step * 0.8 >= target.length) {
        window.clearInterval(timer);
        setOnAir(target);
      }
    }, 38);
    return () => window.clearInterval(timer);
  }, [index]);

  const aim = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const node = monitor.current;
    if (!node || event.pointerType !== "mouse") return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty("--tilt-x", `${(-y * 4).toFixed(2)}deg`);
    node.style.setProperty("--tilt-y", `${(x * 6).toFixed(2)}deg`);
    node.style.setProperty("--glare-x", `${(x + 0.5) * 100}%`);
    node.style.setProperty("--glare-y", `${(y + 0.5) * 100}%`);
  }, []);
  const relax = useCallback(() => {
    monitor.current?.style.setProperty("--tilt-x", "0deg");
    monitor.current?.style.setProperty("--tilt-y", "0deg");
  }, []);

  const tune = useCallback((next: number) => {
    if (next === active.current) return;
    active.current = next;
    setIndex(next);
    // Each channel gets its own pitch so switching feels like turning a dial.
    playSound("channel-switch", undefined, 0.88 + (next % 4) * 0.09);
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
          trigger: pinned,
          pin: pinned,
          start: "top top",
          end: () => "+=" + window.innerHeight * 0.35 * featuredProjects.length,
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
  const cover = projectCover(project);
  return (
    <section
      id="work"
      ref={section}
      tabIndex={-1}
      className={styles.section}
      aria-labelledby="work-title"
    >
      <div data-signal-anchor aria-hidden="true" />
      <div
        ref={panel}
        className={styles.deck}
        style={
          {
            "--channel-accent": themes[project.accentTheme].phosphor,
          } as React.CSSProperties
        }
      >
        <p className={styles.label}>03 / work</p>
        <span
          className={styles.ghost}
          key={`ghost-${index}`}
          aria-hidden="true"
        >
          {String(index + 1).padStart(2, "0")}
        </span>
        <h2 id="work-title" data-decrypt="">
          Work
        </h2>
        <div className={styles.grid}>
          <div className={styles.list}>
            <span className={styles.bar} ref={bar} aria-hidden="true" />
            <ol className={styles.channels} aria-label="Featured channels">
              {featuredProjects.map((entry, i) => (
                <li
                  key={entry.slug}
                  style={
                    {
                      "--entry-accent": themes[entry.accentTheme].phosphor,
                    } as React.CSSProperties
                  }
                >
                  <Link
                    data-cursor="open"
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
                    <span className={styles.channelYear}>
                      {entry.origin && (
                        <span className={styles.originLabel}>
                          {entry.origin.label} ·{" "}
                        </span>
                      )}
                      <span>
                        {entry.year} <b aria-hidden="true">↗</b>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          <div className={styles.output}>
            <div
              className={styles.monitor}
              data-cursor="view"
              ref={monitor}
              onPointerMove={aim}
              onPointerLeave={relax}
            >
              <Fragment key={project.slug}>
                <div className={styles.picture}>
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
                  <div className={styles.burst} aria-hidden="true" />
                  <span className={styles.channelTag} aria-hidden="true">
                    CH.{String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                {project.previewImage && (
                  <MonitorPreview
                    src={project.previewImage}
                    alt={project.previewAlt ?? ""}
                    visible={visible && phase === "live"}
                    effects={effects}
                  />
                )}
              </Fragment>
              <OriginStamp
                origin={project.origin}
                placement="monitor"
                enabled={phase === "live" && visible}
                monitor={monitor}
              />
              <span className={styles.glare} aria-hidden="true" />
              <span className={styles.meter} aria-hidden="true">
                {[0, 1, 2, 3, 4].map((bar) => (
                  <i
                    key={`${project.slug}-${bar}`}
                    style={{ "--bar": bar } as React.CSSProperties}
                  />
                ))}
              </span>
            </div>
            <h3 className={styles.onAir} aria-label={project.title}>
              <span aria-hidden="true">{onAir}</span>
            </h3>
            <p className={styles.summary}>{project.summary}</p>
            <ul className={styles.tags} aria-label="Technology stack">
              {project.stack.map((tag) => (
                <li key={tag}>[ {tag} ]</li>
              ))}
            </ul>
            <div className={styles.actions}>
              {project.links.live && (
                <a href={project.links.live} data-magnet>
                  [ VISIT ↗ ]
                </a>
              )}
              <Link href={`/work/${project.slug}`} data-magnet>
                [ CASE FILE ]
              </Link>
            </div>
          </div>
        </div>
        <ol className={styles.carousel} aria-label="Featured projects">
          {featuredProjects.map((entry) => (
            <li
              key={entry.slug}
              style={
                {
                  "--entry-accent": themes[entry.accentTheme].phosphor,
                } as React.CSSProperties
              }
            >
              <Link href={`/work/${entry.slug}`}>
                <div className={styles.mobileCover}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={projectCover(entry)}
                    alt={entry.coverAlt ?? ""}
                    width={1000}
                    height={680}
                    loading="lazy"
                  />
                  <OriginStamp
                    origin={entry.origin}
                    placement="cover"
                    enabled={phase === "live" && visible}
                  />
                </div>
                <strong>{entry.title}</strong>
                {entry.origin && (
                  <small className={styles.mobileOrigin}>
                    {entry.origin.label} · {entry.year}
                  </small>
                )}
                <p>{entry.summary}</p>
              </Link>
            </li>
          ))}
        </ol>
        <Link
          className={styles.archive}
          href="/work"
          data-magnet
          data-cursor="archive"
        >
          all {site.projects.length} projects <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
