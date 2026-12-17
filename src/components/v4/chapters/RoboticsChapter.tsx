import { TransitionLink } from "../TransitionLink";
import { robotics, roboticsStatus } from "@/content/robotics";

export function RoboticsChapter() {
  const isLive = roboticsStatus === "live" && robotics.length > 0;

  return (
    <section
      id="robotics"
      className="v4-section v4-robotics"
      data-section="robotics"
      aria-labelledby="robotics-title"
      tabIndex={-1}
    >
      <div className="v4-machine-scene">
        <h1 id="robotics-title" className="v4-scene-title">
          Robotics
        </h1>
        <div
          className="v4-formation v4-formation--silhouette"
          data-dots="robotics"
          aria-hidden="true"
        >
          <svg
            className="v4-formation-fallback v4-silhouette-svg"
            viewBox="-50 -50 100 100"
            aria-hidden="true"
          >
            <path d="M-36 38H-6M-22 38V20L-2 -14L26 -8L35 -14M26 -8L35 -2" />
            <circle cx="-22" cy="20" r="6" />
            <circle cx="-2" cy="-14" r="5" />
            <circle cx="26" cy="-8" r="4" />
          </svg>
        </div>

        <div className="v4-chapter-lead" data-reveal>
          {isLive ? (
            <p className="v4-coming-line">
              {robotics.length}{" "}
              {robotics.length === 1 ? "robotics build" : "robotics builds"} —
              hardware, mechanisms and control loops.
            </p>
          ) : (
            <div className="v4-coming-block">
              <p className="v4-coming-line">Robotics builds coming soon.</p>
              <TransitionLink href="/contact" className="v4-pill">
                Get in touch <span aria-hidden="true">↗</span>
              </TransitionLink>
            </div>
          )}
        </div>
      </div>

      {isLive && (
        <ul className="v4-robotics-list">
          {robotics.map((entry) => (
            <li key={entry.slug} className="v4-robotics-item">
              <div className="v4-robotics-head">
                <h3>{entry.title}</h3>
                <span className="v4-label">{entry.date}</span>
              </div>
              <p>{entry.summary}</p>
              {entry.images.length > 0 && (
                <div className="v4-robotics-media">
                  {entry.images.map((src, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={src}
                      src={src}
                      alt={`${entry.title} photo ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                    />
                  ))}
                </div>
              )}
              {entry.links && entry.links.length > 0 && (
                <div className="v4-robotics-links">
                  {entry.links.map((link) => (
                    <a
                      key={link.href}
                      className="v4-chip"
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {link.label} ↗
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
