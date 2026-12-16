import { ComingSoon } from "../interludes/Interludes";
import { CommitLine } from "./SoonExtras";
import { GlyphHeading } from "../../ui/GlyphHeading";
import { site } from "@/content/site";
import { ExperienceMotion } from "./ExperienceMotion";

function shortHash(seed: string) {
  let hash = 2166136261;
  for (const char of seed)
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}

function Typed({ text }: { text: string }) {
  return (
    <span className="git-typed">
      <span className="git-text">{text}</span>
      <span className="git-type-text" aria-hidden="true" />
    </span>
  );
}
const isCurrent = (end: string) => /^(present|current|now)$/i.test(end.trim());

export function Experience({ chapter = "05" }: { chapter?: string }) {
  const empty = site.experience.length === 0;
  const head = site.experience.findLastIndex((job) => isCurrent(job.end));
  return (
    <section
      id="experience"
      tabIndex={-1}
      className={`panel experience-panel${empty ? " compact-soon" : ""}`}
      aria-labelledby="experience-title"
    >
      <div className="section-copy experience-heading">
        <p className="section-label" data-decrypt="">
          {chapter} / experience
        </p>
        <GlyphHeading id="experience-title" text="Experience" />
        {!empty && (
          <p className="git-command">
            <span aria-hidden="true">$ </span>git log --graph
          </p>
        )}
      </div>
      <div data-signal-anchor aria-hidden="true" />
      {empty ? (
        <ComingSoon once>
          <p>&gt; awaiting first commit…</p>
          <CommitLine />
        </ComingSoon>
      ) : (
        <>
          <ExperienceMotion />
          <div className="git-log">
            <svg
              viewBox="0 0 8 100"
              preserveAspectRatio="none"
              className="git-rail"
              aria-hidden="true"
            >
              <path data-git-rail pathLength="1" d="M4 0V100" />
            </svg>
            <ol className="git-commits">
              {site.experience.map((job, index) => (
                <li
                  className="git-commit"
                  key={`${job.company}-${job.start}-${index}`}
                >
                  <span className="git-node" data-git-node aria-hidden="true" />
                  <div className="git-meta">
                    <code>
                      {job.hash ||
                        shortHash(`${job.company}${job.role}${job.start}`)}
                    </code>
                    <span>
                      {job.start} <span aria-hidden="true">→</span> {job.end}
                    </span>
                  </div>
                  <h3>
                    feat: joined {job.company} as {job.role}
                  </h3>
                  <ul className="git-highlights">
                    {job.highlights.map((line, row) => (
                      <li key={row}>
                        <Typed text={line} />
                      </li>
                    ))}
                  </ul>
                  {job.branches && job.branches.length > 0 && (
                    <ul
                      className="git-branches"
                      aria-label="Side projects and freelance"
                    >
                      {job.branches.map((branch, branchIndex) => (
                        <li key={branchIndex} className="git-branch">
                          <svg
                            viewBox="0 0 56 100"
                            preserveAspectRatio="none"
                            className="git-fork"
                            aria-hidden="true"
                          >
                            <path
                              data-git-fork
                              pathLength="1"
                              d="M1 1 C1 12 37 14 37 29 L37 70 C37 85 1 86 1 99"
                            />
                          </svg>
                          <div className="git-branch-content">
                            <div className="git-meta">
                              <code>
                                {branch.hash ||
                                  shortHash(branch.label + branch.date)}
                              </code>
                              <span>{branch.date}</span>
                            </div>
                            <h4>{branch.label}</h4>
                            <p>
                              <Typed text={branch.summary} />
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {index === head && (
                    <div className="git-head">
                      <span aria-hidden="true">└─ </span>HEAD -&gt; main
                      <span aria-hidden="true" className="git-caret">
                        █
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
