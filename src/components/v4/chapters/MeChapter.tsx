import { heroMetrics, site } from "@/content/site";
import { HeroInteractionHint } from "../HeroInteractionHint";
import { TransitionLink } from "../TransitionLink";

export function MeChapter({ contributions }: { contributions: number | null }) {
  return (
    <section
      id="me"
      className="v4-chapter v4-me"
      data-section="me"
      aria-labelledby="hero-title"
      tabIndex={-1}
    >
      <div className="v4-identity">
        <figure className="v4-identity-figure">
          <div
            className="v4-hero-portrait"
            data-dots="portrait"
            data-stage="hero"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={site.avatar.image}
              alt={`Portrait of ${site.name}`}
              width={1254}
              height={1254}
              fetchPriority="high"
              data-portrait
            />
          </div>
          <HeroInteractionHint />
        </figure>
        <h1 id="hero-title" className="v4-scene-title v4-identity-name">
          {site.name.split(" ").map((word) => (
            <span key={word}>{word} </span>
          ))}
        </h1>
        <div className="v4-identity-caption">
          <p className="v4-label">{site.role}</p>
          <p>{site.hero.headline.join(" ")}.</p>
          <TransitionLink
            href="/projects"
            className="v4-pill v4-pill--solid"
            data-cursor="Open"
          >
            Explore projects <span aria-hidden="true">→</span>
          </TransitionLink>
        </div>
        <dl className="v4-identity-stats" aria-label="At a glance">
          {heroMetrics.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {contributions !== null && (
            <div>
              <dt>Contributions this year</dt>
              <dd>{contributions}</dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  );
}
