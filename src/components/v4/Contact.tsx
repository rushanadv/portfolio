import { site, socialLinks } from "@/content/site";
import { Line } from "./Reveal";
import { CopyEmail, LocalTime } from "./ContactBits";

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
        data-stage="contact"
        aria-hidden="true"
      />
      <h2 id="contact-title" className="v4-contact-title" data-reveal>
        <Line>Let&rsquo;s build</Line>
        <Line delay={0.08}>
          something <em>real.</em>
        </Line>
      </h2>
      <div className="v4-contact-actions" data-reveal>
        <a
          className="v4-email"
          href={`mailto:${site.email}`}
          data-cursor="Write"
        >
          {site.email}
        </a>
        <div className="v4-buttons">
          <CopyEmail email={site.email} />
          {socialLinks.map((link) => (
            <a
              key={link.label}
              className="v4-pill"
              href={link.href}
              target="_blank"
              rel="noreferrer"
              data-cursor="Open"
            >
              {link.label} <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </div>
      <footer className="v4-footer">
        <span>
          © {year} {site.name}
        </span>
        <LocalTime />
        <a href="#hero" data-cursor="Top">
          Back to top ↑
        </a>
      </footer>
    </section>
  );
}
