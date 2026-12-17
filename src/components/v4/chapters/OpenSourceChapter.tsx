import { openSource, openSourceStatus } from "@/content/openSource";
import { site } from "@/content/site";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";

const KIND_LABELS = {
  pr: "Pull request",
  issue: "Issue",
  package: "Package",
  maintainer: "Maintainer",
} as const;

export function OpenSourceChapter() {
  const isLive = openSourceStatus === "live" && openSource.length > 0;
  const cols = 16;
  const rows = 7;

  return (
    <section
      id="opensource"
      className="v4-section v4-opensource"
      data-section="opensource"
      aria-labelledby="opensource-title"
      tabIndex={-1}
    >
      <ChapterTransition id="opensource">
        <ChapterCard
          num="05"
          name="Open source"
          emphasis="shared"
          chapterId="opensource"
          titleId="opensource-title"
          meta={
            isLive
              ? `${String(openSource.length).padStart(2, "0")} entries`
              : undefined
          }
        />

        <div className="v4-formation-spread v4-formation-spread--coming">
          <div
            className="v4-formation v4-formation--grid"
            data-dots="opensource"
            aria-hidden="true"
          >
            <svg
              className="v4-formation-fallback v4-silhouette-svg"
              viewBox="0 0 160 70"
              aria-hidden="true"
            >
              {Array.from({ length: cols * rows }, (_, idx) => {
                const col = Math.floor(idx / rows);
                const row = idx % rows;
                const active = (col * 7 + row * 3) % 5 === 0;
                return (
                  <rect
                    key={idx}
                    x={col * 10 + 1}
                    y={row * 10 + 1}
                    width={7}
                    height={7}
                    rx={1.5}
                    opacity={active ? 0.85 : 0.25}
                  />
                );
              })}
            </svg>
          </div>

          <div className="v4-chapter-lead" data-reveal>
            {isLive ? (
              <p className="v4-coming-line">
                {openSource.length}{" "}
                {openSource.length === 1
                  ? "open-source entry"
                  : "open-source entries"}{" "}
                — upstream PRs, issues and shared packages.
              </p>
            ) : (
              <div className="v4-coming-block">
                <p className="v4-coming-line">
                  Coming soon — I&apos;m putting this together.
                </p>
                {site.socials.github && (
                  <a
                    className="v4-pill"
                    href={site.socials.github}
                    target="_blank"
                    rel="noreferrer"
                    data-cursor="Visit"
                  >
                    GitHub profile <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </ChapterTransition>

      {isLive && (
        <ul className="v4-oss-list">
          {openSource.map((entry) => (
            <li key={entry.url} className="v4-oss-item">
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="v4-oss-link"
              >
                <span className="v4-label">
                  {entry.repo} · {KIND_LABELS[entry.kind]}
                  {entry.kind === "pr" && entry.merged !== undefined
                    ? ` · ${entry.merged ? "Merged" : "Open"}`
                    : ""}
                </span>
                <strong>{entry.title}</strong>
                <span className="v4-oss-summary">{entry.summary}</span>
                <span className="v4-label">{entry.date}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
