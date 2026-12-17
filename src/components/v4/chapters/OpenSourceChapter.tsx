import { openSource, openSourceStatus } from "@/content/openSource";
import { site } from "@/content/site";

const KIND_LABELS = {
  pr: "Pull request",
  issue: "Issue",
  package: "Package",
  maintainer: "Maintainer",
} as const;

export function OpenSourceChapter() {
  const isLive = openSourceStatus === "live" && openSource.length > 0;

  return (
    <section
      id="opensource"
      className="v4-section v4-opensource"
      data-section="opensource"
      aria-labelledby="opensource-title"
      tabIndex={-1}
    >
      <div className="v4-machine-scene">
        <h1 id="opensource-title" className="v4-scene-title">
          Open source
        </h1>
        <div
          className="v4-formation v4-formation--grid"
          data-dots="opensource"
          aria-hidden="true"
        >
          <svg
            className="v4-formation-fallback v4-silhouette-svg"
            viewBox="0 0 160 78"
          >
            <path d="M8 40H152M24 40L52 12H104L132 40M39 40L65 66H122M68 40L86 22H114M93 40L121 68H152M10 63H18L40 40" />
            {[8, 24, 40, 68, 93, 132, 152].map((x) => (
              <circle key={x} cx={x} cy={40} r={2.8} />
            ))}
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
                Open-source contributions coming soon.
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
