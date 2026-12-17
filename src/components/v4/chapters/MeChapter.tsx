import { aboutCopy, heroMetrics, site } from "@/content/site";
import { ChapterCard } from "../ChapterCard";
import { HeroInteractionHint } from "../HeroInteractionHint";
import { PagePager } from "../PagePager";
import { Line } from "../Reveal";
import { TransitionLink } from "../TransitionLink";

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
              <Line delay={0.44}>{site.bio}</Line>
            </p>
            <div className="v4-hero-actions">
              <TransitionLink
                href="/projects"
                className="v4-pill v4-pill--solid"
                data-cursor="Open"
              >
                Explore projects <span aria-hidden="true">→</span>
              </TransitionLink>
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

        <div className="v4-me-band">
          <dl
            className="v4-metrics v4-metrics--inline"
            aria-label={aboutCopy.headline}
          >
            {heroMetrics.map(({ label, value }) => (
              <div key={label}>
                <dt className="v4-label">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            {contributions !== null && (
              <div>
                <dt className="v4-label">This year</dt>
                <dd>{contributions}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      <PagePager current="me" />
    </section>
  );
}
