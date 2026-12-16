"use client";

import { site } from "@/content/site";
import { rewindToTop } from "@/lib/terminalEffects";
import { GlyphHeading } from "../../ui/GlyphHeading";
import { ClockTime } from "../../ui/ClockTime";
import styles from "./terminal.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerDetails}>
        <span>© 2026</span>
        <span>built with too much coffee &amp; GLSL</span>
        <span className={styles.footerClock} title={site.timeZone}>
          <ClockTime /> local
        </span>
        <a
          href="#hero"
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            const url = new URL(location.href);
            url.hash = "";
            if (location.hash) history.replaceState(history.state, "", url);
            document.getElementById("hero")?.focus({ preventScroll: true });
            rewindToTop();
          }}
        >
          Rewind to top <span aria-hidden="true">↑</span>
        </a>
      </div>
      <GlyphHeading text={site.name} className={styles.footerName} />
    </footer>
  );
}
