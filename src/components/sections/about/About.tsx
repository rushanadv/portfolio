import { RevealTitle } from "../../ui/RevealTitle";
import { AboutIdCard } from "./AboutIdCard";
import { AboutTerminal } from "./AboutTerminal";
import styles from "./about.module.css";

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
        className={`panel section-panel about-panel ${styles.layout}`}
      >
        <div className={styles.main}>
          <p className="section-label" data-decrypt="">
            02 / about
          </p>
          <RevealTitle id="about-title">About</RevealTitle>
        </div>
        <AboutTerminal />
        <AboutIdCard />
      </div>
    </section>
  );
}
