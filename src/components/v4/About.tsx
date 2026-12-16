import { aboutCopy, heroMetrics, site } from "@/content/site";
import { Line } from "./Reveal";
import { ScrambleLabel } from "./character/ScrambleLabel";

export function About() {
  return (
    <section
      id="about"
      className="v4-section v4-about"
      data-section="about"
      aria-labelledby="about-title"
      tabIndex={-1}
    >
      <p className="v4-label v4-section-label" data-reveal>
        <Line>
          <ScrambleLabel>01 — About</ScrambleLabel>
        </Line>
      </p>
      <div className="v4-formation-spread v4-formation-spread--identity">
        <div
          className="v4-formation v4-formation--name"
          data-stage="about"
          data-dots="name"
          aria-hidden="true"
        >
          <span className="v4-formation-fallback">{site.name}</span>
        </div>
        <div className="v4-about-body" data-reveal>
          <h2 id="about-title" className="v4-spread-title">
            <Line>{site.name}</Line>
          </h2>
          <p>{site.bio}</p>
          <a
            className="v4-now"
            href={`https://${site.currentlyBuilding}`}
            target="_blank"
            rel="noreferrer"
            data-cursor="Visit"
          >
            <span className="v4-live" aria-hidden="true" />
            Currently building <strong>{site.currentlyBuilding}</strong>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      <div className="v4-formation-spread v4-formation-spread--metrics">
        <div className="v4-formation" data-dots="stats" aria-hidden="true">
          <span className="v4-formation-fallback">
            {heroMetrics.map(({ value }) => value).join(" / ")}
          </span>
        </div>
        <div className="v4-about-body" data-reveal>
          <h3 className="v4-spread-title">{aboutCopy.headline}</h3>
          <dl className="v4-metrics">
            {heroMetrics.map(({ label, value }) => (
              <div key={label}>
                <dt className="v4-label">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
