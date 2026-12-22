"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { site } from "@/content/site";

const words = site.statement.split(" ");

export function About() {
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!document.documentElement.classList.contains("exp")) return;
    const element = text.current!;
    const spans = [...element.children] as HTMLElement[];
    let lit = -1;
    const tick = () => {
      const { top } = element.getBoundingClientRect();
      const view = window.innerHeight;
      // Every word is lit by the time the page comes to rest on this block.
      const spare = view - element.parentElement!.offsetHeight;
      const end = (spare > 0 ? spare / 2 : spare) + view * 0.04;
      const progress = (view * 0.82 - top) / (view * 0.82 - end);
      const next = Math.round(
        Math.max(0, Math.min(1, progress)) * spans.length,
      );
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
      data-scene="about"
      data-ground="warm"
      aria-labelledby="about-title"
    >
      <h2 id="about-title" className="visually-hidden">
        About
      </h2>
      <div data-rest="">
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
