"use client";

import { useV4, sectionLabels, v4Sections } from "@/lib/v4/store";

export function SectionCounter() {
  const section = useV4((state) => state.section);
  const index = v4Sections.indexOf(section);
  return (
    <p className="v4-counter v4-label" aria-hidden="true">
      <span key={section}>
        {String(index).padStart(2, "0")} — {sectionLabels[section]}
      </span>
    </p>
  );
}
