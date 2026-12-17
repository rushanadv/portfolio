import type { V4Section } from "@/lib/v4/store";
import { ScrambleLabel } from "./character/ScrambleLabel";
import { Line } from "./Reveal";

export function ChapterCard({
  num,
  name,
  emphasis,
  chapterId,
  titleId,
  meta,
  compact = false,
}: {
  num: string;
  name: string;
  emphasis: string;
  chapterId: V4Section;
  titleId?: string;
  meta?: string;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <header
        className="v4-chapter-card v4-chapter-card--compact"
        data-chapter-card={chapterId}
      >
        <div className="v4-chapter-meta">
          <span className="v4-chapter-num" aria-hidden="true">
            {num}
          </span>
          <p className="v4-label">
            <ScrambleLabel>{`${num} — ${name}`}</ScrambleLabel>
          </p>
        </div>
        <p className="v4-chapter-kicker" aria-hidden="true">
          <span>{name}</span> <em>{emphasis}</em>
        </p>
      </header>
    );
  }

  return (
    <header
      className="v4-chapter-card"
      data-chapter-card={chapterId}
      data-reveal
    >
      <div className="v4-chapter-meta">
        <span className="v4-chapter-num" aria-hidden="true">
          {num}
        </span>
        <p className="v4-label v4-section-label">
          <Line>
            <ScrambleLabel>{`${num} — ${name}`}</ScrambleLabel>
          </Line>
        </p>
        {meta && <p className="v4-label v4-chapter-count">{meta}</p>}
      </div>
      <h2 id={titleId} className="v4-chapter-title">
        <Line>
          <span>{name}</span> <em>{emphasis}</em>
        </Line>
      </h2>
    </header>
  );
}
