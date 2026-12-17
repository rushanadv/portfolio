"use client";

import {
  chapterRoutes,
  sectionLabels,
  v4Sections,
  type V4Section,
} from "@/lib/v4/store";
import { playTick } from "@/lib/v4/sound";
import { TransitionLink } from "./TransitionLink";

const TOTAL = v4Sections.length;

export function PagePager({ current }: { current: V4Section }) {
  const idx = v4Sections.indexOf(current);
  const prev = v4Sections[(idx - 1 + TOTAL) % TOTAL];
  const next = v4Sections[(idx + 1) % TOTAL];
  const prevNum = String(((idx - 1 + TOTAL) % TOTAL) + 1).padStart(2, "0");
  const nextNum = String(((idx + 1) % TOTAL) + 1).padStart(2, "0");

  return (
    <nav className="v4-pager" aria-label="Chapter pagination">
      <TransitionLink
        href={chapterRoutes[prev]}
        className="v4-pager-link v4-pager-link--prev"
        data-cursor="Prev"
        onPointerEnter={playTick}
      >
        <span className="v4-label">Previous · {prevNum}</span>
        <span className="v4-pager-name">
          <span aria-hidden="true">←</span> {sectionLabels[prev]}
        </span>
      </TransitionLink>

      <TransitionLink
        href={chapterRoutes[next]}
        className="v4-pager-link v4-pager-link--next"
        data-cursor="Next"
        onPointerEnter={playTick}
      >
        <span className="v4-label">Next · {nextNum}</span>
        <span className="v4-pager-name">
          {sectionLabels[next]} <span aria-hidden="true">→</span>
        </span>
      </TransitionLink>
    </nav>
  );
}
