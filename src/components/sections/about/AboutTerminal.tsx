"use client";

import { useEffect, useRef } from "react";
import { aboutCopy, site } from "@/content/site";
import styles from "./about.module.css";

const marks = new RegExp(`(${site.bioHighlights.join("|")})`, "gi");

function highlight(text: string) {
  return text
    .split(marks)
    .map((value, index) =>
      index % 2 ? <mark key={index}>{value}</mark> : value,
    );
}

export function AboutTerminal() {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = body.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        node.dataset.typed = "";
        observer.disconnect();
      },
      { threshold: 0.1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.terminal}>
      <div className={styles.title}>
        <span aria-hidden="true">■</span> about.md
      </div>
      <div ref={body} className={`decrypt-text ${styles.terminalBody}`}>
        <p className={styles.prompt}>$ cat about.md</p>
        <h3>{highlight(aboutCopy.headline)}</h3>
        <p>{highlight(site.bio)}</p>
        <p>{aboutCopy.closer}</p>
      </div>
    </div>
  );
}
