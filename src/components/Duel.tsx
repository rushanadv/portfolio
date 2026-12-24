"use client";

import Link from "next/link";
import { useEffect } from "react";
import { stage } from "@/lib/stage";

const idle = 0.16;
const power = (value: number) => () => void (stage.throttle = value);

/**
 * One screen for the fight: its video, and beside it the way into the game,
 * whose robot starts up when you reach for it.
 */
export function Duel({
  style,
  children,
}: {
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  useEffect(() => {
    // Without a pointer there is no reaching for it, so it simply runs.
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    stage.throttle = fine ? idle : 1;
    return power(1);
  }, []);

  return (
    <div className="duel" data-scene="duel" style={style}>
      <div className="duel-stage">
        <h3>Then it got loud.</h3>
        {children}
        <Link
          className="duel-poster"
          href="/robot"
          onPointerEnter={(event) =>
            event.pointerType === "mouse" && power(1)()
          }
          onPointerLeave={(event) =>
            event.pointerType === "mouse" && power(idle)()
          }
          onFocus={power(1)}
          onBlur={power(idle)}
        >
          <span className="duel-names">
            You against <span>Syntax Error</span>
          </span>
          <span className="duel-note">
            My combat robot has a rival. Someone has to drive.
          </span>
          <span className="duel-go">Take the controls</span>
        </Link>
      </div>
    </div>
  );
}
