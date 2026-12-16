import { site, socialLinks } from "@/content/site";
import { ContactFinale } from "./ContactFinale";
import { Line } from "./Reveal";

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
        <Line>04 — Contact</Line>
      </p>
      <div
        className="v4-contact-stage"
        data-dots="hello"
        data-stage="contact"
        aria-hidden="true"
      />
      <ContactFinale
        name={site.name}
        email={site.email}
        socials={socialLinks}
        year={year}
      />
    </section>
  );
}
