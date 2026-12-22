import Image from "next/image";
import { robotics } from "@/content/robotics";
import { FightVideo } from "./FightVideo";

export function Robotics() {
  const [line, arm, combat] = robotics;
  return (
    <section
      id="robotics"
      className="robotics"
      data-scene="robotics"
      data-ground="hazard"
      aria-labelledby="robotics-title"
    >
      <div className="robotics-stage" data-act="robotics">
        <h2 id="robotics-title" className="robotics-title">
          <span className="clip">
            <span>Before code,</span>
          </span>
          <span className="clip">
            <span>robots.</span>
          </span>
        </h2>
      </div>
      <div className="robotics-body" data-flow="" data-reading="">
        <article className="fight">
          <div className="fight-text">
            <h3>{combat.title}</h3>
            <p className="meta">
              {combat.event}, {combat.displayDate}
            </p>
            <p>{combat.built}</p>
            <p>{combat.summary}</p>
          </div>
          <FightVideo {...combat.video!} />
          {combat.media!.map((media) => (
            <Image
              key={media.src}
              src={media.src}
              alt={media.alt}
              width={media.width}
              height={media.height}
              sizes="(max-width: 767px) 92vw, 45vw"
            />
          ))}
        </article>
        <div className="earlier">
          {[line, arm].map((entry) => (
            <article key={entry.slug}>
              <h3>{entry.title}</h3>
              <p className="meta">
                {entry.event}, {entry.round}
                {entry.result && `. ${entry.result}.`}
              </p>
              <p>{entry.built}</p>
              <p>{entry.summary}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
