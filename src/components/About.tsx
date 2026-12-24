"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { stage } from "@/lib/stage";

const words = site.statement.split(" ");

export function About() {
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!document.documentElement.classList.contains("exp")) return;
    const element = text.current!;
    const spans = [...element.children] as HTMLElement[];
    const section = element.closest("section")!;
    let lit = -1;
    let read = 0;
    const tick = (_: number, deltaMs: number) => {
      const { top, height } = section.getBoundingClientRect();
      const view = window.innerHeight;
      if (top > view || top + height < 0) return;
      // The words hold still while the visitor scrolls through them.
      const progress = 0.05 - top / ((height - view) * 0.86);
      const goal = Math.max(0, Math.min(1, progress));
      // However fast that is, they light up at the pace of reading.
      read = Math.min(goal, read + deltaMs / 5200);
      stage.read = read;
      const next = Math.round(stage.read * spans.length);
      if (next === lit) return;
      lit = next;
      spans.forEach((span, i) => span.toggleAttribute("data-lit", i < next));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <section
      id="about"
      className="about"
      data-flow=""
      data-slow=""
      data-scene="about"
      data-ground="warm"
      aria-labelledby="about-title"
    >
      <div className="about-stage">
        <h2 id="about-title" className="visually-hidden">
          About
        </h2>
        <p ref={text} className="about-text">
          {words.map((word, i) => (
            <span key={i}>{word} </span>
          ))}
        </p>
        <dl className="about-facts">
          <div>
            <dt>Building now</dt>
            <dd>
              <Link className="link" href={`/work/${site.now.slug}`}>
                {site.now.label}
              </Link>
            </dd>
          </div>
          <div>
            <dt>Open to</dt>
            <dd>{site.openTo}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
