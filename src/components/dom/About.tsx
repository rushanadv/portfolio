import { RevealTitle } from "./RevealTitle";
import { site } from "@/content/site";
import { AboutIdCard } from "./AboutIdCard";
import { DecryptText } from "./DecryptText";
import { AboutFlashlight, MagneticBio, NowNext } from "./AboutPlayground";
import { AboutBody } from "./AboutBody";

// The first sentence becomes the big statement; the rest reads as body copy.
const split = site.bio.indexOf(". ");
const statement = split > 0 ? site.bio.slice(0, split + 1) : site.bio;
const rest = split > 0 ? site.bio.slice(split + 2) : "";

export function About() {
  return (
    <section
      id="about"
      tabIndex={-1}
      className="scroll-about"
      aria-labelledby="about-title"
    >
      <div data-scroll-pin className="panel section-panel about-panel">
        <AboutFlashlight />
        <MagneticBio />
        <div className="section-copy about-copy">
          <p className="section-label">02 / about</p>
          <RevealTitle id="about-title">About</RevealTitle>
          <div className="about-statement">
            <DecryptText text={statement} phrases={site.bioHighlights} />
          </div>
          {rest && <AboutBody text={rest} phrases={site.bioHighlights} />}
          <NowNext />
        </div>
        <AboutIdCard />
      </div>
    </section>
  );
}
