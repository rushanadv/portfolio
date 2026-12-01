"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { ClockTime } from "./ClockTime";
import { CertVault } from "./CertVault";

const rows: [string, React.ReactNode][] = [
  [
    "Status",
    <span key="s" className="id-online">
      ● Online
    </span>,
  ],
  ["Location", site.location],
  [
    "Local time",
    <span key="t">
      <ClockTime /> <span>{site.timeZone}</span>
    </span>,
  ],
  ["Currently", `Building ${site.currentlyBuilding}`],
  ["Stack", "learning, in public"],
  ["Open to", "internships / freelance"],
];

export function AboutIdCard() {
  const card = useRef<HTMLElement>(null);
  const [ping, setPing] = useState<number | null>(null);

  useEffect(() => {
    const node = card.current;
    if (!node) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) node.dataset.live = "true";
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (calm) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = node.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        node.style.setProperty("--tilt-x", `${(-y * 14).toFixed(2)}deg`);
        node.style.setProperty("--tilt-y", `${(x * 18).toFixed(2)}deg`);
        node.style.setProperty("--shine-x", `${(x + 0.5) * 100}%`);
        node.style.setProperty("--shine-y", `${(y + 0.5) * 100}%`);
      });
    };
    const leave = () => {
      node.style.setProperty("--tilt-x", "0deg");
      node.style.setProperty("--tilt-y", "0deg");
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);

    let cancelled = false;
    const measure = async () => {
      const start = performance.now();
      try {
        await fetch("/icon.svg", { cache: "no-store" });
        if (!cancelled) setPing(Math.round(performance.now() - start));
      } catch {
        if (!cancelled) setPing(null);
      }
    };
    void measure();
    const timer = window.setInterval(measure, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <aside className="about-system id-card" aria-label="System info" ref={card}>
      <h3>
        <span aria-hidden="true">┌─</span> SYSTEM INFO
        <span className="id-badge" aria-hidden="true">
          ID·{site.initials}
        </span>
      </h3>
      <dl>
        {rows.map(([label, value], index) => (
          <div key={label} style={{ "--row": index } as React.CSSProperties}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div style={{ "--row": rows.length } as React.CSSProperties}>
          <dt>Ping</dt>
          <dd>
            <span className="id-ping">
              {ping === null ? "-- ms" : `${ping} ms`}
            </span>
          </dd>
        </div>
      </dl>
      <div className="id-print" aria-hidden="true">
        <span className="id-print-lines" />
        <span className="id-print-scan" />
        <small>BIOMETRIC MATCH · RA</small>
      </div>
      <div className="id-vault">
        <CertVault />
      </div>
      <span className="id-shine" aria-hidden="true" />
    </aside>
  );
}
