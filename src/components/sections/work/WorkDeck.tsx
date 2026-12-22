"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { featuredProjects, projectCover } from "@/lib/projectMedia";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { scrollImmediately } from "@/lib/lenis";
import { playSound } from "@/lib/audio";
import { themes } from "@/lib/themes";
import { workSignal } from "@/lib/workSignal";
import { useSiteStore } from "@/store/useSiteStore";
import { OriginStamp } from "./OriginStamp";
import styles from "./workDeck.module.css";

const desktop =
  "(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const travelEnd = 0.88;
const channel = (index: number) => String(index + 1).padStart(2, "0");
const total = String(featuredProjects.length).padStart(2, "0");

export function WorkDeck() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const focusCard = useRef<(index: number) => void>(null);
  const live = useSiteStore((state) => state.introState === "live");

  const counter = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    const row = track.current;
    const output = counter.current;
    if (!row || !output) return;
    let frame = 0;
    let stride = 1;
    const update = () => {
      frame = 0;
      const index = gsap.utils.clamp(
        0,
        featuredProjects.length - 1,
        Math.round(row.scrollLeft / stride),
      );
      output.textContent = `${channel(index)} / ${total}`;
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(() => {
      const [first, second] = row.children;
      if (first instanceof HTMLElement && second instanceof HTMLElement) {
        stride = Math.max(1, second.offsetLeft - first.offsetLeft);
      }
      update();
    });
    observer.observe(row);
    row.addEventListener("scroll", scroll, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const root = section.current;
    const panel = stage.current;
    const row = track.current;
    const heading = title.current;
    const copy = intro.current;
    const progress = fill.current;
    const pill = label.current;
    if (
      !live ||
      !root ||
      !panel ||
      !row ||
      !heading ||
      !copy ||
      !progress ||
      !pill
    )
      return;

    registerScrollTrigger();
    const media = gsap.matchMedia();
    media.add(desktop, () => {
      const cards = Array.from(row.querySelectorAll<HTMLLIElement>("li"));
      const centers = new Array<number>(cards.length);
      let middle = 1;
      let first = 0;
      let last = 0;
      let velocity = 0;
      let latestScroll = -1;
      let tuned = -1;
      const measure = () => {
        middle = root.clientWidth / 2;
        cards.forEach((card, index) => {
          centers[index] = card.offsetLeft + card.offsetWidth / 2;
        });
        first = middle * 1.1;
        last = middle - centers[centers.length - 1];
      };
      measure();

      const shape = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          pin: panel,
          start: "top top",
          end: () => "+=" + (row.scrollWidth - innerWidth * 0.65),
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefreshInit: measure,
        },
      });
      shape
        .fromTo(
          row,
          { x: () => first },
          { x: () => last, ease: "none", duration: travelEnd },
          0,
        )
        .fromTo(
          row,
          { opacity: 0, filter: "blur(10px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.13,
            ease: "power2.out",
          },
          0,
        )
        .fromTo(
          [row, copy, heading],
          { opacity: 1, filter: "blur(0px)" },
          {
            opacity: 0,
            filter: "blur(12px)",
            duration: 1 - travelEnd,
            ease: "power2.in",
            immediateRender: false,
          },
          travelEnd,
        )
        .fromTo(
          heading,
          { yPercent: 0 },
          {
            yPercent: -20,
            duration: 1 - travelEnd,
            ease: "power2.in",
            immediateRender: false,
          },
          travelEnd,
        )
        .fromTo(
          progress,
          { scaleX: 0 },
          { scaleX: 1, duration: 1, ease: "none" },
          0,
        );
      const pin = shape.scrollTrigger!;
      gsap
        .timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 60%",
            end: "top top",
            scrub: true,
          },
        })
        .fromTo(
          heading,
          { yPercent: 40, opacity: 0, filter: "blur(14px)" },
          { yPercent: 0, opacity: 1, filter: "blur(0px)" },
          0,
        )
        .fromTo(copy, { opacity: 0 }, { opacity: 1 }, 0);
      const marquee = root.previousElementSibling;
      if (marquee?.matches(".motion-marquee")) {
        gsap.to(marquee, {
          filter: "blur(16px)",
          scaleX: 1.04,
          opacity: 0,
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top bottom",
            end: "top 45%",
            scrub: true,
          },
        });
      }
      const nextHeading = root.nextElementSibling?.querySelector("h2");
      if (nextHeading)
        gsap.from(nextHeading, {
          opacity: 0,
          filter: "blur(10px)",
          scrollTrigger: {
            trigger: nextHeading,
            start: "top 95%",
            end: "top 65%",
            scrub: true,
          },
        });
      const x = gsap.quickTo(pill, "x", { duration: 0.35, ease: "power3.out" });
      const y = gsap.quickTo(pill, "y", { duration: 0.35, ease: "power3.out" });
      const hide = () =>
        gsap.to(pill, {
          opacity: 0,
          scale: 0.6,
          duration: 0.2,
          overwrite: "auto",
        });
      let current: HTMLElement | null = null;
      const move = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || !(event.target instanceof Element))
          return;
        const card = event.target.closest<HTMLElement>("[data-project-label]");
        if (!card) return;
        x(Math.min(event.clientX + 18, innerWidth - pill.offsetWidth - 8));
        y(Math.min(event.clientY + 14, innerHeight - 30));
        if (card === current) return;
        current = card;
        pill.textContent = card.dataset.projectLabel ?? "";
        pill.style.backgroundColor = card.dataset.accent ?? "";
        pill.style.color = card.dataset.accentInk ?? "";
        gsap.to(pill, {
          opacity: 1,
          scale: 1,
          duration: 0.25,
          overwrite: "auto",
        });
      };
      const leave = () => {
        current = null;
        hide();
      };
      row.addEventListener("pointermove", move, { passive: true });
      row.addEventListener("pointerleave", leave);

      const render = () => {
        if (
          document.hidden ||
          (!pin.isActive && (pin.progress === 0 || pin.progress === 1))
        )
          return;
        const position = pin.scroll();
        const speed = position === latestScroll ? 0 : pin.getVelocity();
        latestScroll = position;
        velocity += (speed - velocity) * 0.12;
        if (Math.abs(velocity) < 0.1) velocity = 0;
        if (speed) workSignal.velocity = speed;
        const offset = Number(gsap.getProperty(row, "x"));
        let nearest = 0;
        let distance = Infinity;
        cards.forEach((_, index) => {
          const d = gsap.utils.clamp(
            -1.4,
            1.4,
            (centers[index] + offset - middle) / middle,
          );
          const edge = Math.abs(d);
          if (edge < distance) {
            distance = edge;
            nearest = index;
          }
          cards[index].style.transform =
            `rotateY(${d * -14}deg) translateZ(${-edge * 120}px) scale(${1 - edge * 0.06}) skewX(${gsap.utils.clamp(-6, 6, velocity / 300)}deg)`;
          cards[index].style.opacity = String(1 - Math.min(edge, 1) * 0.45);
        });
        if (nearest !== tuned) {
          if (tuned >= 0 && useSiteStore.getState().soundOn)
            playSound("channel-switch", undefined, 0.88 + (nearest % 4) * 0.09);
          tuned = nearest;
        }
      };
      gsap.ticker.add(render);
      let focusFrame = 0;
      focusCard.current = (index) => {
        cancelAnimationFrame(focusFrame);
        focusFrame = requestAnimationFrame(() => {
          leave();
          const position = gsap.utils.clamp(
            0,
            1,
            (centers[index] - middle + first) / (first - last),
          );
          const p =
            index === cards.length - 1
              ? travelEnd - 0.001
              : position * travelEnd;
          scrollImmediately(pin.start + (pin.end - pin.start) * p);
          ScrollTrigger.update();
          pin.getTween()?.progress(1);
          shape.progress(p);
          render();
        });
      };
      return () => {
        row.removeEventListener("pointermove", move);
        row.removeEventListener("pointerleave", leave);
        gsap.ticker.remove(render);
        focusCard.current = null;
        cancelAnimationFrame(focusFrame);
        gsap.killTweensOf(pill);
        cards.forEach((card) => {
          card.style.removeProperty("transform");
          card.style.removeProperty("opacity");
        });
      };
    });
    return () => media.revert();
  }, [live]);

  return (
    <section
      ref={section}
      className={styles.gallery}
      id="work"
      aria-labelledby="work-title"
      tabIndex={-1}
    >
      <div ref={stage} className={styles.stage}>
        <p className={styles.chapter}>03 · Work</p>
        <p ref={intro} className={styles.intro}>
          Things I&apos;ve built: shipped products, hackathon builds and
          experiments, each in its own colour.
        </p>
        <h2 ref={title} className={styles.title} id="work-title">
          Selected Work
        </h2>
        <ol ref={track} className={styles.track} aria-label="Featured projects">
          {featuredProjects.map((project, index) => {
            const accent = themes[project.accentTheme].phosphor;
            return (
              <li
                className={styles.card}
                key={project.slug}
                style={{ "--card-accent": accent } as React.CSSProperties}
              >
                <Link
                  href={`/work/${project.slug}`}
                  aria-label={`${project.title}, ${project.year}, ${project.role}`}
                  data-project-label={[project.title, project.origin?.label]
                    .filter(Boolean)
                    .join(" · ")}
                  data-accent={accent}
                  data-accent-ink="#050607"
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible"))
                      focusCard.current?.(index);
                  }}
                >
                  <div className={styles.media}>
                    <Image
                      src={projectCover(project)}
                      alt={project.coverAlt ?? ""}
                      fill
                      sizes="(min-width: 1024px) 40vw, 82vw"
                      loading={index < 2 ? "eager" : "lazy"}
                    />
                    {project.previewImage && (
                      <Image
                        className={styles.preview}
                        src={project.previewImage}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 40vw, 82vw"
                      />
                    )}
                    <OriginStamp
                      origin={project.origin}
                      placement="cover"
                      enabled={live}
                      animate={false}
                    />
                  </div>
                  <span className={styles.meta}>
                    <span>
                      {channel(index)}/{total}
                    </span>
                    <strong>
                      {project.title}
                      {project.origin && (
                        <small className={styles.mobileOrigin}>
                          {project.origin.label}
                        </small>
                      )}
                    </strong>
                    <span>{project.year}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <output
          ref={counter}
          className={styles.counter}
          aria-label="Gallery position"
          aria-live="off"
        >
          01 / {total}
        </output>
        <div className={styles.cursorLabel} ref={label} aria-hidden="true" />
        <div className={styles.progress} aria-hidden="true">
          <span ref={fill} />
        </div>
      </div>
      <Link className={styles.archive} href="/work">
        Full archive →
      </Link>
    </section>
  );
}
