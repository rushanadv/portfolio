import { site } from "@/content/site";
import { Line } from "./Reveal";

export function Hero({ contributions }: { contributions: number | null }) {
  const [first, second] = site.hero.headline;
  // The last word of the headline is set in the serif italic.
  const split = second.lastIndexOf(" ");
  const lead = second.slice(0, split + 1);
  const accent = second.slice(split + 1);
  const stats = [
    site.hero.monthsBuilding !== null && {
      value: String(site.hero.monthsBuilding),
      label: "Months building",
    },
    { value: `${site.hero.projectCountFloor}+`, label: "Projects shipped" },
    contributions !== null && {
      value: String(contributions),
      label: "Contributions this year",
    },
  ].filter(Boolean) as { value: string; label: string }[];

  return (
    <section
      id="hero"
      className="v4-hero"
      data-section="hero"
      aria-labelledby="hero-title"
      tabIndex={-1}
    >
      <div className="v4-hero-top">
        <p className="v4-label">
          <Line>{site.role}</Line>
        </p>
        <ul className="v4-stats" aria-label="In numbers">
          {stats.map((stat, i) => (
            <li key={stat.label}>
              <Line delay={0.28 + 0.06 * i}>
                <strong>{stat.value}</strong>
                <small>{stat.label}</small>
              </Line>
            </li>
          ))}
        </ul>
      </div>

      <div className="v4-hero-portrait" data-dots="portrait" data-stage="hero">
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

      <h1 id="hero-title" className="v4-hero-title">
        <span className="v4-sr">{site.name}. </span>
        <span className="v4-hero-row">
          <Line delay={0.12}>{first}</Line>
        </span>
        <span className="v4-hero-row v4-hero-row--end">
          <Line delay={0.2}>
            {lead}
            <em>{accent}</em>
          </Line>
        </span>
      </h1>

      <div className="v4-hero-bottom">
        <p className="v4-hero-intro">
          <Line delay={0.44}>
            {site.name} — a student developer shipping products, hackathon
            builds and experiments for the web.
          </Line>
        </p>
        <a className="v4-scroll-cue" href="#about" data-cursor="Scroll">
          <span>Scroll</span>
          <i aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
