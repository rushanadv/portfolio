import { aboutCopy, site } from "@/content/site";
import { certificates } from "@/content/certificates";
import { ClockTime } from "../../ui/ClockTime";
import { SectionLink } from "../../ui/SectionLink";
import styles from "./about.module.css";
import { CertVault } from "./CertVault";

export function AboutIdCard() {
  return (
    <aside className={styles.card} aria-label="Details">
      <div className={styles.title}>
        <span aria-hidden="true">■</span> dossier.txt
      </div>
      <div className={styles.cardBody}>
        <dl className={styles.rows}>
          <div>
            <dt data-decrypt="">Status</dt>
            <dd className="dossier-status">
              <i aria-hidden="true" /> online
            </dd>
          </div>
          <div>
            <dt data-decrypt="">Local time</dt>
            <dd>
              <ClockTime /> IST
            </dd>
          </div>
          <div>
            <dt data-decrypt="">Open to</dt>
            <dd>internships, freelance</dd>
          </div>
          <div>
            <dt data-decrypt="">Certificates</dt>
            <dd>
              <CertVault link linkLabel={String(certificates.length)} />
            </dd>
          </div>
        </dl>
        <div className={styles.log}>
          <h3>git log --oneline</h3>
          <ol>
            {aboutCopy.buildLog.map(({ label, slug }) => (
              <li key={slug}>
                <span>{label}</span>
                <strong>
                  {
                    site.projects.find((project) => project.slug === slug)
                      ?.title
                  }
                </strong>
              </li>
            ))}
          </ol>
        </div>
        <div className={styles.actions}>
          <SectionLink section="contact" className={styles.internships}>
            Open to internships
          </SectionLink>
          <CertVault link />
        </div>
      </div>
    </aside>
  );
}
