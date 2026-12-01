import { site } from "@/content/site";
import { SectionLink } from "./SectionLink";

export function Hero() {
  return (
    <section
      id="hero"
      tabIndex={-1}
      className="panel hero"
      aria-labelledby="hero-title"
    >
      <div className="hero-copy">
        <p className="identity">
          <span aria-hidden="true" />
          {site.name} / {site.role}
        </p>
        <h1 id="hero-title">
          SIGNAL<span aria-hidden="true">.</span>
        </h1>
        <p className="hero-tagline">{site.tagline}</p>
        <SectionLink className="read-link" section="work">
          <span aria-hidden="true">↘</span> Explore work
        </SectionLink>
      </div>
      <div className="portrait-frame" aria-hidden="true">
        <span className="frame-top">FIG. 01 / GLYPH PORTRAIT</span>
        <span className="frame-center">+</span>
        <span className="frame-bottom">
          +<span>ASCII / LIVE</span>
        </span>
      </div>
    </section>
  );
}
