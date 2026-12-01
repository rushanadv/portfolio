import { RevealTitle } from "./RevealTitle";
import { site, socialLinks } from "@/content/site";
import { TerminalWindow } from "./TerminalWindow";
import { ContactExtras, TerminalBoot } from "./ContactExtras";
import styles from "./terminal.module.css";

export function Terminal() {
  return (
    <section
      id="contact"
      tabIndex={-1}
      className={`panel ${styles.contact}`}
      aria-labelledby="contact-title"
    >
      <div className={styles.header}>
        <RevealTitle id="contact-title">Contact</RevealTitle>
        <a className={styles.email} href={`mailto:${site.email}`}>
          Say hello <span aria-hidden="true">→</span>
        </a>
        {socialLinks.length > 0 && (
          <ul className="socials">
            {socialLinks.map(({ label, href }) => (
              <li key={label}>
                <a href={href}>{label}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ContactExtras />
      <div className="term-wrap">
        <TerminalWindow />
        <TerminalBoot />
      </div>
    </section>
  );
}
