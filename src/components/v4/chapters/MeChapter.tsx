import { aboutCopy, heroMetrics, site } from "@/content/site";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";
import { HeroInteractionHint } from "../HeroInteractionHint";
import { Line } from "../Reveal";

export function MeChapter({ contributions }: { contributions: number | null }) {
  const [first, second] = site.hero.headline;
  const split = second.lastIndexOf(" ");
  const lead = second.slice(0, split + 1);
  const accent = second.slice(split + 1);

  return (
    <section
      id="me"
      className="v4-chapter v4-me"
      data-section="me"
      aria-labelledby="hero-title"
      tabIndex={-1}
    >
      <ChapterTransition id="me">
        <div className="v4-hero">
          <ChapterCard
            num="01"
            name="Me"
            emphasis="alive"
            chapterId="me"
            compact
          />

          <div className="v4-hero-spread">
            <div className="v4-hero-copy">
              <p className="v4-label">
                <Line>{site.role}</Line>
              </p>
              <h1 id="hero-title" className="v4-hero-title">
                <span className="v4-sr">{site.name}. </span>
                <Line delay={0.12}>{first} </Line>
                <span className="v4-tx-type">
                  <span className="v4-tx-type-text">
                    {lead}
                    <em>{accent}</em>
                  </span>
                </span>
              </h1>
              <p className="v4-hero-intro">
                <Line delay={0.44}>
                  {site.name} — a student developer shipping products, hackathon
                  builds and experiments for the web.
                </Line>
              </p>
            </div>

            <figure className="v4-hero-figure">
              <div
                className="v4-hero-portrait"
                data-dots="portrait"
                data-dots-trigger=""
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
          </div>

          <div className="v4-hero-bottom">
            <a
              className="v4-scroll-cue"
              href="#me-identity"
              data-cursor="Scroll"
            >
              <span>Scroll</span>
              <i aria-hidden="true" />
            </a>
            {contributions !== null && (
              <p className="v4-label v4-hero-contributions">
                {contributions} Contributions this year
              </p>
            )}
          </div>
        </div>
      </ChapterTransition>

      <div id="me-identity" className="v4-about">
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
            <h2 className="v4-spread-title">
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
      </div>
    </section>
  );
}
