import Link from "next/link";
import { openSource } from "@/content/openSource";
import { RevealTitle } from "@/components/ui/RevealTitle";
import { OpenSourceMotion } from "./OpenSourceMotion";
import styles from "./openSource.module.css";

const formatDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatCount = new Intl.NumberFormat("en-GB");

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-cursor="open"
      data-magnet=""
    >
      {children} <span aria-hidden="true">↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function DiffCount({
  value,
  label,
}: {
  value: number;
  label: "files" | "lines";
}) {
  return (
    <span>
      <span className="sr-only">
        {formatCount.format(value)} {label}
      </span>
      <span aria-hidden="true">
        <span data-log-count={value}>{formatCount.format(value)}</span> {label}
      </span>
    </span>
  );
}

export function OpenSource({ chapter }: { chapter: string }) {
  return (
    <section
      id="open-source"
      tabIndex={-1}
      className={styles.section}
      aria-labelledby="open-source-title"
    >
      <header>
        <p className="section-label" data-decrypt="">
          {chapter} / open source
        </p>
        <RevealTitle id="open-source-title">Open source</RevealTitle>
      </header>
      <div className={styles.graph} data-source-graph="">
        <span className={styles.rail} data-log-rail="" aria-hidden="true" />
        <span className={styles.pulse} data-log-pulse="" aria-hidden="true">
          ▓
        </span>
        <OpenSourceMotion />
        <ol className={styles.log}>
          {openSource.map((entry) => (
            <li key={entry.url} className={styles.entry} data-log-entry="">
              <span className={styles.node} aria-hidden="true">
                <span data-log-node="" />
              </span>
              <div className={styles.meta}>
                <code>
                  <span className="sr-only">{entry.hash ?? entry.kind}</span>
                  <span data-log-hash="" aria-hidden="true">
                    {entry.hash ?? entry.kind}
                  </span>
                </code>
                <time dateTime={entry.date}>
                  {formatDate.format(new Date(entry.date))}
                </time>
              </div>
              <h3>{entry.title}</h3>
              <p>
                {entry.repo}
                {entry.projectHref === "/work/docsdrive" && (
                  <> · a teammate’s hackathon repo</>
                )}
              </p>
              <div className={styles.diff}>
                {entry.files !== undefined && (
                  <DiffCount value={entry.files} label="files" />
                )}
                {entry.lines !== undefined && (
                  <DiffCount value={entry.lines} label="lines" />
                )}
                {entry.languages?.length ? (
                  <span>{entry.languages.join(" / ")}</span>
                ) : null}
              </div>
              {!!entry.files && (
                <div className={styles.cells} aria-hidden="true">
                  {Array.from({ length: entry.files }, (_, i) => (
                    <span key={i} data-log-cell="" />
                  ))}
                </div>
              )}
              {!!entry.areas?.length && (
                <ul className={styles.areas} aria-label="Areas">
                  {entry.areas.map((area) => (
                    <li key={area}>
                      <code>{area}</code>
                    </li>
                  ))}
                </ul>
              )}
              <div className={styles.selection}>
                <p>{entry.summary}</p>
                {entry.badge && (
                  <span
                    className={styles.stamp}
                    data-log-stamp=""
                    aria-hidden="true"
                  >
                    <strong>Selected</strong>
                    <span>{entry.badge}</span>
                  </span>
                )}
              </div>
              <div className={styles.links}>
                <ExternalLink href={entry.url}>
                  {entry.kind === "commit"
                    ? "View commit"
                    : "View contribution"}
                </ExternalLink>
                {entry.hubUrl && (
                  <ExternalLink href={entry.hubUrl}>XERJ profile</ExternalLink>
                )}
                {entry.corpusUrl && (
                  <ExternalLink href={entry.corpusUrl}>
                    Corpus page
                  </ExternalLink>
                )}
                {entry.projectHref && (
                  <Link
                    href={entry.projectHref}
                    data-cursor="open"
                    data-magnet=""
                  >
                    DocsDrive case page <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className={styles.head}>
          <code>HEAD → main</code>{" "}
          <span data-log-cursor="" aria-hidden="true">
            █
          </span>
        </p>
      </div>
    </section>
  );
}
