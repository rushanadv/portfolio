import { site } from "@/content/site";
import { GlyphHeading } from "../../ui/GlyphHeading";
import { AboutDecode } from "./AboutDecode";
import styles from "./about.module.css";

// v3: one idea per screen. The first two sentences of the bio, nothing invented.
const lede = site.bio
  .split(/(?<=\.)\s+/)
  .slice(0, 2)
  .join(" ");
const marks = new RegExp(`(${site.bioHighlights.join("|")})`, "gi");

export function About() {
  return (
    <section
      id="about"
      tabIndex={-1}
      className="scroll-about"
      aria-labelledby="about-title"
    >
      <div
        data-scroll-pin
        className={`panel section-panel about-panel v3-stage ${styles.layout}`}
      >
        <div className={`v3-title ${styles.main}`}>
          <p className="section-label" data-decrypt="">
            02 / about
          </p>
          <GlyphHeading id="about-title" text="About" />
        </div>
        <div data-stage="centre" aria-hidden="true" />
        <div data-signal-anchor aria-hidden="true" />
        <div className={`v3-body ${styles.body}`}>
          <p className="decrypt-text">
            {lede
              .split(marks)
              .map((part, index) =>
                index % 2 ? <mark key={index}>{part}</mark> : part,
              )}
          </p>
          <AboutDecode />
        </div>
      </div>
    </section>
  );
}
