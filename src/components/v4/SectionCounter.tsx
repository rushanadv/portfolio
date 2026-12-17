"use client";

import { useV4, sectionLabels, v4Sections } from "@/lib/v4/store";

export function SectionCounter() {
  const section = useV4((state) => state.section);
  const index = v4Sections.indexOf(section);
  const num = String(Math.max(1, index + 1)).padStart(2, "0");
  return (
    <p className="v4-counter v4-reel-counter v4-label" aria-hidden="true">
      <span key={section}>
        {num} · {sectionLabels[section]}
      </span>
    </p>
  );
}
