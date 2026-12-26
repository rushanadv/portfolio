"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Controls, Side } from "@/lib/arena";
import { Roll } from "./Roll";

/** The letters of a name are the robot's armour: every hit knocks one off. */
const names: Record<Side, string> = { you: "RUSHAN", rival: "SYNTAX ERROR" };
const spares = "FIX IT";
const count = (name: string) => name.replace(" ", "").length;
const full = { you: count(names.you), rival: count(names.rival) };
const keys: Record<string, "up" | "down" | "left" | "right" | "saw"> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  Space: "saw",
};
const format = (seconds: number) => seconds.toFixed(1);

function Name({ side, left }: { side: Side; left: number }) {
  const name = names[side];
  const space = name.indexOf(" ");
  return (
    <p
      className="drive-name"
      data-side={side}
      role="img"
      aria-label={`${name}: ${left} of ${full[side]} letters left`}
    >
      {[...name.replace(" ", "")].map((letter, i) => (
        <span
          key={i}
          aria-hidden="true"
          data-gone={i >= left || undefined}
          data-space={i === space || undefined}
        >
          {letter}
        </span>
      ))}
    </p>
  );
}

/** The combat robot in its arena, with the visitor at the controls. */
export function RobotGame() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const controls = useRef<Controls>({ drive: 0, steer: 0, saw: false });
  const restart = useRef<() => void>(() => {});
  const [phase, setPhase] = useState<
    "loading" | "ready" | "driving" | "won" | "lost" | "failed"
  >("loading");
  const [left, setLeft] = useState(full);
  const [result, setResult] = useState({ time: 0, best: 0 });

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const asked = controls.current;
    let arena: Awaited<
      ReturnType<typeof import("@/lib/arena").startArena>
    > | null = null;
    let stopped = false;
    const tick = (time: number, delta: number) => {
      arena?.frame(time, delta);
    };
    void import("@/lib/arena")
      .then(({ startArena }) =>
        startArena(
          canvas.current!,
          spares,
          full,
          asked,
          {
            start: () => setPhase("driving"),
            armour: (side, letters) =>
              setLeft((all) => ({ ...all, [side]: letters })),
            finish(won, time) {
              if (!won) return setPhase("lost");
              let best = time;
              try {
                best = Math.min(
                  time,
                  Number(localStorage.getItem("robot-fight")) || Infinity,
                );
                localStorage.setItem("robot-fight", String(best));
              } catch {}
              setResult({ time, best });
              setPhase("won");
            },
          },
          calm,
        ),
      )
      .then((started) => {
        if (stopped) return started.stop();
        arena = started;
        restart.current = () => {
          started.reset();
          setLeft(full);
          setPhase("ready");
        };
        gsap.ticker.add(tick);
        setPhase("ready");
      })
      .catch(() => setPhase("failed"));

    const held = new Set<string>();
    const read = () => {
      const down = (name: string) =>
        [...held].some((code) => keys[code] === name) ? 1 : 0;
      asked.drive = down("up") - down("down");
      asked.steer = down("right") - down("left");
      asked.saw = down("saw") === 1;
    };
    const press = (event: KeyboardEvent) => {
      if (!keys[event.code] || event.metaKey || event.ctrlKey || event.altKey)
        return;
      // Space still presses a focused button or link.
      if (
        event.code === "Space" &&
        (event.target as Element).closest?.("a, button")
      )
        return;
      event.preventDefault();
      held.add(event.code);
      read();
    };
    const release = (event: KeyboardEvent) => {
      if (held.delete(event.code)) read();
    };
    const drop = () => {
      held.clear();
      read();
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", drop);
    return () => {
      stopped = true;
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", drop);
      gsap.ticker.remove(tick);
      arena?.stop();
      Object.assign(asked, { drive: 0, steer: 0, saw: false });
    };
  }, []);

  useEffect(() => {
    if (phase === "won" || phase === "lost")
      again.current?.focus({ preventScroll: true });
  }, [phase]);

  const steer = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const reach = box.width / 2;
    let x = (event.clientX - box.left - reach) / reach;
    let y = (event.clientY - box.top - reach) / reach;
    const far = Math.hypot(x, y);
    if (far > 1) {
      x /= far;
      y /= far;
    }
    stick.current!.style.translate = `${x * reach * 0.6}px ${y * reach * 0.6}px`;
    const dead = (n: number) => (Math.abs(n) < 0.16 ? 0 : n);
    controls.current.drive = -dead(y);
    controls.current.steer = dead(x);
  };
  const letGo = () => {
    stick.current!.style.translate = "";
    controls.current.drive = controls.current.steer = 0;
  };

  return (
    <main
      id="main"
      tabIndex={-1}
      className="drive"
      data-pin="duel"
      data-reading=""
      data-phase={phase}
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label="A yellow combat robot with a spinning saw faces a low white robot with a spinning drum, in a black plywood arena"
      />
      <div className="drive-intro" inert={phase !== "ready"}>
        <h1>Drive my robot</h1>
        <p>
          The white one is Syntax Error. It flashes before it charges. Dodge,
          then saw it while it is stunned.
        </p>
        <p className="drive-keys">
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> or arrow keys to drive
          </span>
          <span>
            <kbd>Space</kbd> to run the saw
          </span>
        </p>
        <p className="drive-touch">Left thumb drives, right thumb saws.</p>
      </div>
      <Name side="you" left={left.you} />
      <Name side="rival" left={left.rival} />
      <div className="drive-pads" aria-hidden="true">
        <div
          className="pad"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            steer(event);
          }}
          onPointerMove={(event) =>
            event.currentTarget.hasPointerCapture(event.pointerId) &&
            steer(event)
          }
          onPointerUp={letGo}
          onPointerCancel={letGo}
        >
          <div ref={stick} />
        </div>
        <div
          className="pad pad-saw"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            controls.current.saw = true;
          }}
          onPointerUp={() => (controls.current.saw = false)}
          onPointerCancel={() => (controls.current.saw = false)}
        >
          Saw
        </div>
      </div>
      <div className="drive-done" role="status">
        {(phase === "won" || phase === "lost") && (
          <>
            <h2>{phase === "won" ? "Error fixed." : "Still broken."}</h2>
            <p>
              {phase === "lost"
                ? `Syntax Error still has ${left.rival} ${left.rival === 1 ? "letter" : "letters"}. Saw the FIX IT blocks to win yours back.`
                : `Done in ${format(result.time)} seconds${
                    result.best < result.time
                      ? `. Your best is ${format(result.best)}.`
                      : ", your best so far."
                  }`}
            </p>
            <div>
              <button
                ref={again}
                type="button"
                className="button"
                onClick={() => {
                  again.current?.blur();
                  restart.current();
                }}
              >
                <Roll>Fight again</Roll>
              </button>
              <Link className="text-button" href="/#robotics">
                Back to the robots
              </Link>
            </div>
          </>
        )}
        {phase === "failed" && (
          <>
            <h2>The arena needs WebGL.</h2>
            <p>This browser could not start it.</p>
            <div>
              <Link className="button" href="/#robotics">
                <Roll>Back to the robots</Roll>
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
