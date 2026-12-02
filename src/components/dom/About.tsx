import { RevealTitle } from "./RevealTitle";
import { aboutCopy, site } from "@/content/site";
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
          <p className="section-label">02 / about</p>
          <RevealTitle id="about-title">About</RevealTitle>
          <AboutTerminal />
        </div>
        <div className={styles.sidebar}>
          <div className={styles.log}>
            <h3>git log</h3>
            <ol>
              {aboutCopy.buildLog.map(({ label, slug, message }) => (
                <li key={slug}>
                  <span className={styles.ref}>{label}</span>
                  <p>
                    <strong>
                      {
                        site.projects.find((project) => project.slug === slug)
                          ?.title
                      }
                    </strong>{" "}
                    · {message}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <AboutIdCard />
        </div>
      </div>
    </section>
  );
}
