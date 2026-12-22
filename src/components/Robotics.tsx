import Image from "next/image";
import { robotics } from "@/content/robotics";
import { scenes, sceneIndex } from "@/content/scenes";
import { FightVideo } from "./FightVideo";
import { Roll } from "./Roll";
import { Zoom } from "./Zoom";

const own = (id: string) => {
  const { ground, ink } = scenes[sceneIndex(id)];
  return { "--own-ground": ground, "--own-ink": ink } as React.CSSProperties;
};

/** Three machines on one pinned stage, then the arena itself. */
export function Robotics() {
  const [line, arm, combat] = robotics;
  const [arena, award] = combat.media!;
  const machines = [
    { ...line, id: "line-follower", proof: line.media![0] },
    { ...arm, id: "robot-arm", proof: undefined },
    { ...combat, id: "combat", proof: award },
  ];
  return (
    <section id="robotics" className="robotics" aria-label="Robotics">
      <div className="work">
        <div className="work-steps" aria-hidden="true">
          {["robotics", ...machines.map(({ id }) => id)].map((id) => (
            <div key={id} data-scene={id} />
          ))}
        </div>
        <div className="work-stage">
          <div
            className="act robotics-title"
            data-act="robotics"
            style={own("robotics")}
          >
            <h2>
              <span className="clip">
                <span>Before code,</span>
              </span>{" "}
              <span className="clip">
                <span>robots.</span>
              </span>
            </h2>
          </div>
          {machines.map((machine) => (
            <article
              key={machine.id}
              className="act machine"
              data-act={machine.id}
              aria-labelledby={`title-${machine.id}`}
              style={own(machine.id)}
            >
              {machine.id === "line-follower" && (
                <svg
                  className="track"
                  viewBox="0 0 1000 600"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    className="track-wide"
                    d="M-20 352 C 150 352 270 362 318 296 S 352 96 424 112 S 420 292 512 290"
                  />
                  <path
                    className="track-tall"
                    d="M-20 372 C 220 372 260 312 480 312 S 760 372 1020 352"
                  />
                </svg>
              )}
              <p className="act-origin">
                <span className="tag">
                  {machine.result ?? machine.round ?? "Robowar"}
                </span>
                <span>
                  {machine.event}
                  {machine.displayDate && `, ${machine.displayDate}`}
                </span>
              </p>
              {machine.proof && (
                <Zoom
                  className="act-card"
                  label={`Enlarge: ${machine.title}, ${machine.event}`}
                  src={machine.proof.src}
                  alt={machine.proof.alt}
                  caption={`${machine.title}, ${machine.event}`}
                >
                  <Image
                    {...machine.proof}
                    alt={machine.proof.alt}
                    sizes="30vw"
                  />
                </Zoom>
              )}
              <h3
                id={`title-${machine.id}`}
                className="act-title"
                data-long={machine.title.length > 13 || undefined}
              >
                <span className="clip">
                  <span>{machine.title}</span>
                </span>
              </h3>
              <div className="act-body">
                <p>
                  {machine.built} {machine.summary}
                </p>
                {machine.proof && (
                  <div className="act-links">
                    <Zoom
                      className="button"
                      src={machine.proof.src}
                      alt={machine.proof.alt}
                      caption={`${machine.title}, ${machine.event}`}
                    >
                      <Roll>
                        {machine.id === "combat"
                          ? "See the award"
                          : "See the certificate"}
                      </Roll>
                    </Zoom>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="arena" data-flow="" data-reading="" style={own("combat")}>
        <div className="arena-run" data-progress="" suppressHydrationWarning>
          <figure>
            <div>
              <Image {...arena} alt={arena.alt} sizes="100vw" />
            </div>
            <figcaption>
              <strong>The arena.</strong> Plywood, hazard tape and everyone
              watching.
            </figcaption>
          </figure>
        </div>
        <div className="arena-fight">
          <h3>Then it got loud.</h3>
          <FightVideo {...combat.video!} />
        </div>
      </div>
    </section>
  );
}
