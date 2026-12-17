import { site, socialLinks } from "@/content/site";
import { ContactFinale } from "../ContactFinale";

export function ContactChapter() {
  const year = new Date().getFullYear();

  return (
    <section
      id="contact"
      className="v4-section v4-contact"
      data-section="contact"
      aria-labelledby="contact-title"
      tabIndex={-1}
    >
      <ContactFinale
        name={site.name}
        email={site.email}
        socials={socialLinks}
        year={year}
      />
    </section>
  );
}
