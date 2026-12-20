import { robotics } from "@/content/robotics";
import { RevealTitle } from "@/components/ui/RevealTitle";
import { FightVideo, RobotPhoto } from "./RoboticsMedia";
import { RobotDemo } from "./RobotDemo";
import styles from "./robotics.module.css";

export function Robotics({ chapter }: { chapter: string }) {
  return (
    <section
      id="robotics"
      tabIndex={-1}
      className={styles.section}
      aria-labelledby="robotics-title"
    >
      <header>
        <p className="section-label" data-decrypt="">
          {chapter} / robotics
        </p>
        <RevealTitle id="robotics-title">Robotics</RevealTitle>
      </header>
      <div className={styles.entries}>
        {robotics.map((entry) => (
          <article
            key={entry.slug}
            className={styles.entry}
            data-robot={entry.slug}
          >
            <div className={styles.copy}>
              <p className={styles.meta}>
                {[entry.displayDate, entry.event, entry.round]
                  .filter(Boolean)
                  .join(" / ")}
              </p>
              <h3>{entry.title}</h3>
              {entry.built && <p>{entry.built}</p>}
              {entry.result && <p className={styles.result}>{entry.result}</p>}
              <p>{entry.summary}</p>
              {entry.slug === "irc-2024-stage-1" && <RobotDemo kind="line" />}
            </div>
            {entry.slug === "irc-2024-stage-2" && <RobotDemo kind="arm" />}
            {(entry.video || !!entry.media?.length) && (
              <div
                className={styles.media}
                data-has-video={Boolean(entry.video)}
              >
                {entry.video && <FightVideo video={entry.video} />}
                {!!entry.media?.length && (
                  <div className={styles.photos}>
                    {entry.media.map((photo) => (
                      <RobotPhoto key={photo.src} photo={photo} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
