"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { certificates } from "@/content/certificates";
import { ClockTime } from "./ClockTime";
import { SectionLink } from "./SectionLink";
import styles from "./about.module.css";
import { CertVault } from "./CertVault";

const rows: [string, React.ReactNode][] = [
  ["location", site.location],
  [
    "local time",
    <span key="t">
      <ClockTime /> <span className="dossier-muted">IST</span>
    </span>,
  ],
  [
    "status",
    <span key="s" className="dossier-status">
      <i aria-hidden="true" /> online
    </span>,
  ],
  ["open to", "internships, freelance"],
  ["certificates", String(certificates.length)],
];

/** A quiet dossier: hairline rows that type in once. */
export function AboutIdCard() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        node.dataset.live = "true";
        observer.disconnect();
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="dossier" aria-label="Details" ref={root}>
      <p className="section-label">dossier</p>
      <dl>
        {rows.map(([label, value], index) => (
          <div key={label} style={{ "--row": index } as React.CSSProperties}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <SectionLink section="contact" className={styles.internships}>
        Open to internships
      </SectionLink>
      <CertVault link />
    </aside>
  );
}
