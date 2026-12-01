"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

/** Body copy that slides up out of a mask, sentence by sentence, once. */
export function AboutBody({
  text,
  phrases,
}: {
  text: string;
  phrases: string[];
}) {
  const root = useRef<HTMLParagraphElement>(null);
  const sentences = text.match(/[^.!?]+[.!?]?\s*/g) ?? [text];

  useEffect(() => {
    const node = root.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lines = node.querySelectorAll<HTMLElement>(".about-line > span");
    gsap.set(lines, { yPercent: 110 });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        gsap.to(lines, {
          yPercent: 0,
          duration: 0.8,
          ease: "expo.out",
          stagger: 0.06,
        });
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const mark = (sentence: string) => {
    const phrase = phrases.find((p) =>
      sentence.toLowerCase().includes(p.toLowerCase()),
    );
    if (!phrase) return sentence;
    const at = sentence.toLowerCase().indexOf(phrase.toLowerCase());
    return (
      <>
        {sentence.slice(0, at)}
        <em>{sentence.slice(at, at + phrase.length)}</em>
        {sentence.slice(at + phrase.length)}
      </>
    );
  };

  return (
    <p className="about-body" ref={root}>
      {sentences.map((sentence, i) => (
        <span className="about-line" key={i}>
          <span>{mark(sentence)}</span>
        </span>
      ))}
    </p>
  );
}
