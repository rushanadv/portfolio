import { site, socialLinks } from "@/content/site";
import { ContactFinale } from "./ContactFinale";
import { Line } from "./Reveal";
import { ScrambleLabel } from "./character/ScrambleLabel";

export function Contact() {
  const year = new Date().getFullYear();
  return (
    <section
      id="contact"
      className="v4-section v4-contact"
      data-section="contact"
      aria-labelledby="contact-title"
      tabIndex={-1}
    >
      <p className="v4-label v4-section-label" data-reveal>
        <Line>
          <ScrambleLabel>04 — Contact</ScrambleLabel>
        </Line>
      </p>
      <ContactFinale
        name={site.name}
        email={site.email}
        socials={socialLinks}
        year={year}
      />
    </section>
  );
}
