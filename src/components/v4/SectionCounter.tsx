"use client";

import { usePathname } from "next/navigation";
import { sectionForPath, sectionLabels, v4Sections } from "@/lib/v4/store";

export function SectionCounter() {
  const pathname = usePathname() || "/";
  const section = sectionForPath(pathname);
  const index = Math.max(0, v4Sections.indexOf(section)) + 1;
  const num = String(index).padStart(2, "0");

  return (
    <p className="v4-counter v4-label" aria-hidden="true">
      <span key={section}>
        {num} · {sectionLabels[section]}
      </span>
    </p>
  );
}
