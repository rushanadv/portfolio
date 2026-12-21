"use client";

import { ComingSoon } from "../interludes/Interludes";
import { StackLoader } from "./SoonExtras";
import { RevealTitle } from "../../ui/RevealTitle";
import { useEffect, useState } from "react";
import { site, type StackCategory } from "@/content/site";
import { selectStackGroup, stackGroups, stackSignal } from "@/lib/stackSignal";

type OrientationConstructor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

export function Stack({ chapter = "04" }: { chapter?: string }) {
  if (!site.stackComingSoon) return <InteractiveStack chapter={chapter} />;
  const writing = site.stack
    .filter(({ level }) => level !== "Learning")
    .map(({ name }) => name);
  const learning = site.stack
    .filter(({ level }) => level === "Learning")
    .map(({ name }) => name);

  return (
    <section
      id="stack"
      tabIndex={-1}
      className="panel experience-panel compact-soon"
      aria-labelledby="stack-title"
    >
      <div className="section-copy">
        <p className="section-label" data-decrypt="">
          {chapter} / stack
        </p>
        <RevealTitle id="stack-title">Stack</RevealTitle>
      </div>
      <ComingSoon once>
        {writing.length > 0 && <p>&gt; writing {writing.join(" · ")}</p>}
        {learning.length > 0 && (
          <p>&gt; still compiling… learning {learning.join(" · ")}</p>
        )}
        <StackLoader />
      </ComingSoon>
    </section>
  );
}

function InteractiveStack({ chapter }: { chapter: string }) {
  const [category, setCategory] = useState<StackCategory | null>(null);
  const [tiltState, setTiltState] = useState<
    "available" | "listening" | "active" | "unavailable" | null
  >(null);

  useEffect(() => {
    const coarse = matchMedia("(pointer: coarse)");
    const Constructor = window.DeviceOrientationEvent as
      OrientationConstructor | undefined;
    let listening = false;
    let receivedTilt = false;
    const onTilt = (event: DeviceOrientationEvent) => {
      if (event.gamma === null && event.beta === null) return;
      const angle = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
      const lateral =
        (event.gamma ?? 0) * Math.cos(angle) +
        (event.beta ?? 0) * Math.sin(angle);
      stackSignal.tilt = Math.max(-1, Math.min(1, lateral / 28));
      if (!receivedTilt) {
        receivedTilt = true;
        setTiltState("active");
      }
    };
    const update = () => {
      stackSignal.usesTilt = coarse.matches;
      if (!coarse.matches) {
        stackSignal.tilt = 0;
        setTiltState(null);
        receivedTilt = false;
        if (listening) window.removeEventListener("deviceorientation", onTilt);
        listening = false;
        return;
      }
      if (!Constructor) {
        setTiltState(null);
        return;
      }
      setTiltState(Constructor.requestPermission ? "available" : "listening");
      if (!listening) {
        listening = true;
        window.addEventListener("deviceorientation", onTilt, { passive: true });
      }
    };
    update();
    coarse.addEventListener("change", update);
    return () => {
      coarse.removeEventListener("change", update);
      window.removeEventListener("deviceorientation", onTilt);
      stackSignal.tilt = 0;
      stackSignal.usesTilt = false;
      stackSignal.inside = false;
      stackSignal.down = false;
      selectStackGroup(null);
    };
  }, []);

  async function enableTilt() {
    try {
      const Constructor =
        window.DeviceOrientationEvent as OrientationConstructor;
      const result = await Constructor.requestPermission?.();
      setTiltState((status) =>
        status === "active"
          ? status
          : result === "granted"
            ? "listening"
            : "unavailable",
      );
    } catch {
      setTiltState("unavailable");
    }
  }

  const highlight = (group: StackCategory | null) => {
    setCategory(group);
    selectStackGroup(group);
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || stackSignal.usesTilt) return;
    stackSignal.pointerX = event.clientX;
    stackSignal.pointerY = event.clientY;
    stackSignal.inside = true;
  };

  return (
    <section
      id="stack"
      tabIndex={-1}
      className="panel stack-panel"
      aria-labelledby="stack-title"
    >
      <div className="stack-copy section-copy">
        <p className="section-label" data-decrypt="">
          {chapter} / stack
        </p>
        <RevealTitle id="stack-title">Stack</RevealTitle>
        <ul className="stack-legend" aria-label="Technology groups">
          {stackGroups.map(({ id, label }) => (
            <li key={id}>
              <button
                type="button"
                className="stack-category"
                aria-pressed={id === category}
                onPointerEnter={() => highlight(id)}
                onPointerLeave={() => highlight(null)}
                onFocus={() => highlight(id)}
                onBlur={() => highlight(null)}
                onClick={() => {
                  selectStackGroup(null);
                  highlight(id);
                }}
              >
                <span aria-hidden="true">[</span> {label}{" "}
                <span aria-hidden="true">]</span>
              </button>
              <span className="stack-names">
                {site.stack
                  .filter((item) => item.category === id)
                  .map((item) => item.name)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figure className="stack-stage">
        <div
          className="stack-arena"
          aria-hidden="true"
          onPointerEnter={move}
          onPointerMove={move}
          onPointerLeave={() => {
            if (!stackSignal.down) stackSignal.inside = false;
          }}
          onPointerDown={(event) => {
            if (
              event.button !== 0 ||
              event.pointerType === "touch" ||
              stackSignal.usesTilt
            )
              return;
            move(event);
            stackSignal.down = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            move(event);
            stackSignal.down = false;
          }}
          onPointerCancel={() => {
            stackSignal.down = false;
            stackSignal.inside = false;
          }}
          onLostPointerCapture={() => {
            stackSignal.down = false;
            stackSignal.inside = false;
          }}
        >
          <div className="stack-static" aria-hidden="true">
            {site.stack.map((item) => (
              <span key={item.name} data-highlight={item.category === category}>
                {item.mark ?? item.name} <small>{item.name}</small>
              </span>
            ))}
          </div>
        </div>
        <figcaption className="stack-caption">
          <span className="stack-desktop-hint">
            Move to shove. Drag to throw.
          </span>
          <span className="stack-tilt-hint">
            {tiltState === null || tiltState === "unavailable"
              ? "Blocks settle automatically."
              : "Tilt your device to move the pile."}
          </span>
          {tiltState === "available" && (
            <button
              className="stack-tilt-control"
              type="button"
              onClick={() => void enableTilt()}
            >
              Enable tilt
            </button>
          )}
          {tiltState === "unavailable" && (
            <span className="stack-tilt-control" role="status">
              Tilt unavailable
            </span>
          )}
        </figcaption>
      </figure>
    </section>
  );
}
