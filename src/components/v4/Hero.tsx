import { site } from "@/content/site";
import { HeroInteractionHint } from "./HeroInteractionHint";
import { Line } from "./Reveal";

export function Hero({ contributions }: { contributions: number | null }) {
  const [first, second] = site.hero.headline;
  const split = second.lastIndexOf(" ");
  const lead = second.slice(0, split + 1);
  const accent = second.slice(split + 1);

  return (
    <section
      id="hero"
      className="v4-hero"
      data-section="hero"
      aria-labelledby="hero-title"
      tabIndex={-1}
    >
      <div className="v4-hero-spread">
        <div className="v4-hero-copy">
          <p className="v4-label">
            <Line>{site.role}</Line>
          </p>
          <h1 id="hero-title" className="v4-hero-title">
            <span className="v4-sr">{site.name}. </span>
            <Line delay={0.12}>{first} </Line>
            <Line delay={0.2}>
              {lead}
              <em>{accent}</em>
            </Line>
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
        <a className="v4-scroll-cue" href="#about" data-cursor="Scroll">
          <span>Scroll</span>
          <i aria-hidden="true" />
        </a>
        {contributions !== null && (
          <p className="v4-label v4-hero-contributions">
            {contributions} Contributions this year
          </p>
        )}
      </div>
    </section>
  );
}
