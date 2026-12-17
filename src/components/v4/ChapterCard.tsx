import type { V4Section } from "@/lib/v4/store";

export function ChapterCard({
  num,
  name,
  chapterId,
  titleId,
  meta,
}: {
  num: string;
  name: string;
  chapterId: V4Section;
  titleId: string;
  meta?: string;
}) {
  return (
    <header className="v4-reel-chapter" data-chapter-card={chapterId}>
      <div className="v4-reel-chapter-index v4-label" aria-hidden="true">
        <span>{num}</span>
        {meta && <span>{meta}</span>}
      </div>
      <h2 id={titleId} className="v4-reel-title">
        <span className="v4-reel-title-base">{name}</span>
        <span className="v4-reel-title-cut" aria-hidden="true">
          {name}
        </span>
      </h2>
    </header>
  );
}
