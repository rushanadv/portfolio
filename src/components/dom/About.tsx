import { RevealTitle } from "./RevealTitle";
import { site } from "@/content/site";
import { AboutIdCard } from "./AboutIdCard";
import { AboutStickers } from "./AboutStickers";
import { DecryptText } from "./DecryptText";
import { AboutFlashlight, FactReels, MagneticBio } from "./AboutPlayground";

export function About({ commits = null }: { commits?: number | null }) {
  return (
    <section
      id="about"
      tabIndex={-1}
      className="scroll-about"
      aria-labelledby="about-title"
    >
      <div data-scroll-pin className="panel section-panel about-panel">
        <div className="section-copy">
          <RevealTitle id="about-title">About</RevealTitle>
          <DecryptText text={site.bio} phrases={site.bioHighlights} />
          <FactReels />
        </div>
        <AboutFlashlight />
        <MagneticBio />
        <AboutIdCard />
        <AboutStickers commits={commits} />
      </div>
    </section>
  );
}
