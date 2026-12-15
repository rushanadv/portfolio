"use client";

import { useLayoutEffect, useRef } from "react";
import { site } from "@/content/site";
import { playSound } from "@/lib/audio";
import { portraitTransition } from "@/lib/portraitTransition";
import { gsap } from "@/lib/gsap";
import { heroSignal } from "@/lib/heroSignal";
import { useSiteStore } from "@/store/useSiteStore";
import { avatarText } from "@/components/canvas/Avatar";
import portraitStyles from "./hero-portrait.module.css";
import { SectionLink } from "../../ui/SectionLink";

const glyphs = "01<>/{}[];#+*·";

export function Hero({ contributions }: { contributions: number | null }) {
  const scope = useRef<HTMLElement>(null);
  const phase = useSiteStore((state) => state.introState);
  const stats = [
    { label: "Months building", value: site.hero.monthsBuilding },
    { label: "Projects", value: site.hero.projectCountFloor, suffix: "+" },
    { label: "Contributions this year", value: contributions },
  ];

  useLayoutEffect(() => {
    const root = scope.current;
    if (phase !== "live" || !heroSignal.rebooted || !root) return;
    heroSignal.rebooted = false;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (!portraitTransition.enabled) return;
    const formatter = new Intl.NumberFormat("en");
    const context = gsap.context(() => {
      const tl = gsap.timeline();
      const cells = gsap.utils.toArray<HTMLElement>(".hero-letter");
      const labels = cells.map((cell) => cell.querySelector(".hero-ink"));
      const counters = gsap.utils.toArray<HTMLElement>("[data-hero-count]");
      gsap.set(labels, { autoAlpha: 0 });
      cells.forEach((cell, index) => {
        const flight = cell.querySelector<HTMLElement>(".hero-flight");
        if (!flight) return;
        const slot = cell.getBoundingClientRect();
        const x = innerWidth * (innerWidth < 760 ? 0.5 : 0.69) - slot.x;
        const y = innerHeight * 0.44 - slot.y;
        const start = index * 0.017;
        const duration = gsap.utils.random(0.34, 0.62);
        tl.fromTo(
          flight,
          {
            x: x + gsap.utils.random(-innerWidth * 0.28, innerWidth * 0.14),
            y: Math.min(-90, y - innerHeight * gsap.utils.random(0.42, 0.72)),
            scale: 0.18,
            autoAlpha: 0.75,
          },
          {
            x: 0,
            y: 0,
            scale: 0.9,
            autoAlpha: 1,
            duration,
            ease: "back.out(1.5)",
            onUpdate: () => {
              flight.dataset.glyph =
                glyphs[
                  (Math.floor(performance.now() / 45) + index) % glyphs.length
                ];
            },
          },
          start,
        );
        tl.to(
          flight,
          { autoAlpha: 0, duration: 0.11 },
          start + duration - 0.035,
        );
        tl.to(
          labels[index],
          { autoAlpha: 1, duration: 0.16 },
          start + duration - 0.025,
        );
      });
      tl.call(
        () => {
          portraitTransition.landingAt = performance.now();
        },
        [],
        0.9,
      );
      tl.from(
        ".hero-details",
        { y: 9, autoAlpha: 0, duration: 0.44, ease: "power2.out" },
        0.62,
      );
      counters.forEach((counter) => {
        const end = Number(counter.dataset.heroCount);
        const value = { current: 0 };
        counter.textContent = "0";
        tl.to(
          value,
          {
            current: end,
            duration: 0.72,
            ease: "power2.out",
            onStart: () => playSound("key-tick"),
            onUpdate: () => {
              counter.textContent = formatter.format(Math.round(value.current));
            },
            onComplete: () => {
              counter.textContent = formatter.format(end);
            },
          },
          0.76,
        );
      });
    }, root);

    return () => {
      context.revert();
      root
        .querySelectorAll<HTMLElement>("[data-hero-count]")
        .forEach((counter) => {
          counter.textContent = formatter.format(
            Number(counter.dataset.heroCount),
          );
        });
    };
  }, [phase]);

  return (
    <section
      id="hero"
      tabIndex={-1}
      ref={scope}
      className="panel hero"
      aria-labelledby="hero-title"
    >
      <div className="portrait-lock" aria-hidden="true" />
      <div className="hero-copy">
        <h1 id="hero-title" aria-label={site.hero.headline.join(" ")}>
          {site.hero.headline.map((line, lineIndex) => (
            <span
              className="hero-title-line"
              key={lineIndex}
              aria-hidden="true"
            >
              {line.split(" ").map((word, wordIndex) => (
                <span key={wordIndex} className="hero-word">
                  {Array.from(word, (letter, index) => (
                    <span key={index} className="hero-letter">
                      <span className="hero-ink">{letter}</span>
                      <span
                        className="hero-flight"
                        data-glyph={
                          glyphs[
                            (lineIndex * 7 + wordIndex * 3 + index) %
                              glyphs.length
                          ]
                        }
                      />
                    </span>
                  ))}
                  {wordIndex < line.split(" ").length - 1 && " "}
                </span>
              ))}
              {lineIndex < site.hero.headline.length - 1 && " "}
            </span>
          ))}
        </h1>
        <div className="hero-details">
          <p className="identity">
            <span aria-hidden="true" />
            {site.name} / {site.role}
          </p>
          <p className="hero-tagline">{site.tagline}</p>
          <dl className="hero-stats">
            {stats.map(({ label, value, suffix }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {value === null ? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">Unavailable</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" data-hero-count={value}>
                        {value.toLocaleString("en")}
                      </span>
                      {suffix && <span aria-hidden="true">{suffix}</span>}
                      <span className="sr-only">
                        {value.toLocaleString("en")}
                        {suffix}
                      </span>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <SectionLink className="hero-scroll" section="about">
            <span aria-hidden="true">[</span> scroll{" "}
            <span aria-hidden="true">↓ ]</span>
          </SectionLink>
        </div>
      </div>
      {phase === "live" && (
        <pre aria-hidden="true" className={portraitStyles.staticFace}>
          {avatarText}
        </pre>
      )}
      <div className="portrait-frame" aria-hidden="true">
        <span className="frame-top">GLYPH PORTRAIT</span>
        <span className="frame-center">+</span>
        <span className="frame-bottom">
          +<span>ASCII / LIVE</span>
        </span>
      </div>
    </section>
  );
}
