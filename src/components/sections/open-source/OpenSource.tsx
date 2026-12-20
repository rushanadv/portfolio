import Link from "next/link";
import { openSource } from "@/content/openSource";
import { RevealTitle } from "@/components/ui/RevealTitle";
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
      <ol className={styles.log}>
        {openSource.map((entry) => (
          <li key={entry.url} className={styles.entry}>
            <div className={styles.meta}>
              <code>{entry.hash ?? entry.kind}</code>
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
                <span>{formatCount.format(entry.files)} files</span>
              )}
              {entry.lines !== undefined && (
                <span>{formatCount.format(entry.lines)} lines</span>
              )}
              {entry.languages?.length ? (
                <span>{entry.languages.join(" / ")}</span>
              ) : null}
            </div>
            {!!entry.areas?.length && (
              <ul className={styles.areas} aria-label="Areas">
                {entry.areas.map((area) => (
                  <li key={area}>
                    <code>{area}</code>
                  </li>
                ))}
              </ul>
            )}
            <p>{entry.summary}</p>
            <div className={styles.links}>
              <ExternalLink href={entry.url}>
                {entry.kind === "commit" ? "View commit" : "View contribution"}
              </ExternalLink>
              {entry.hubUrl && (
                <ExternalLink href={entry.hubUrl}>XERJ profile</ExternalLink>
              )}
              {entry.corpusUrl && (
                <ExternalLink href={entry.corpusUrl}>Corpus page</ExternalLink>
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
    </section>
  );
}
