import { aboutCopy, site } from "@/content/site";
import { Line } from "./Reveal";

export function About() {
  // Non-breaking hyphens keep words like "Ten-plus" together.
  const words = aboutCopy.headline.replace(/-/g, "\u2011").split(" ");
  const last = words.pop();
  const sentences = site.bio.match(/[^.]+\./g) ?? [site.bio];
  return (
    <section
      id="about"
      className="v4-section v4-about"
      data-section="about"
      aria-labelledby="about-title"
      tabIndex={-1}
    >
      <p className="v4-label v4-section-label" data-reveal>
        <Line>01 — About</Line>
      </p>
      <h2 id="about-title" className="v4-statement" data-reveal>
        <Line>
          {words.map((word, i) => (
            <span key={i} className="v4-word">
              {word}{" "}
            </span>
          ))}
        </Line>
        <Line delay={0.08}>
          <span className="v4-word">
            <em>{last}</em>
          </span>
        </Line>
      </h2>
      <div className="v4-about-stage" data-stage="about" aria-hidden="true">
        <div className="v4-about-anchor" data-dots="name" />
        <div className="v4-about-anchor" data-dots="stats" />
      </div>
      <div className="v4-about-body" data-reveal>
        {sentences.map((sentence, i) => (
          <p key={i}>
            <Line delay={0.1 + i * 0.06}>{sentence.trim()}</Line>
          </p>
        ))}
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
    </section>
  );
}
