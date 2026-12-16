import { GlyphHeading } from "../../ui/GlyphHeading";
import { site } from "@/content/site";
import { TerminalWindow } from "./TerminalWindow";
import { ContactExtras, TerminalBoot } from "./ContactExtras";
import { GlyphText } from "../../ui/GlyphText";
import styles from "./terminal.module.css";

export function Terminal({ chapter = "06" }: { chapter?: string }) {
  return (
    <section
      id="contact"
      tabIndex={-1}
      className={`panel ${styles.contact}`}
      aria-labelledby="contact-title"
    >
      <div className={styles.header}>
        <p className="section-label" data-decrypt="">
          {chapter} / contact
        </p>
        <GlyphHeading id="contact-title" text="Contact" />
        <a
          className={styles.email}
          href={`mailto:${site.email}`}
          data-magnet
          data-cursor="say hi"
        >
          Say hello <span aria-hidden="true">→</span>
        </a>
      </div>
      <div data-signal-anchor aria-hidden="true" />
      <GlyphText text="LET'S TALK" label="Let's talk" />
      <ContactExtras />
      <div className="term-wrap">
        <TerminalWindow />
        <TerminalBoot />
      </div>
    </section>
  );
}
