import { useEffect, useLayoutEffect, useRef } from "react";
import { site } from "@/content/site";
import { heroSignal } from "@/lib/heroSignal";
import { portraitTransition } from "@/lib/portraitTransition";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";

const log = [
  { label: "whoami", dots: 32, result: `${site.name}, ${site.role}` },
  { label: "locating creativity", dots: 19, result: "OK" },
  {
    label: `loading /projects (${site.projects.length})`,
    dots: 17,
    result: "OK",
  },
  { label: "compiling caffeine", dots: 20, result: "OK" },
];
const bios = `SIGNAL BIOS v2.6 (c) 2026 ${site.name}`;
// Small fixed offsets so the log feels like a machine, not a metronome.
const drift = [0, 0.07, -0.04, 0.11, 0.02, -0.05];
const scrambleGlyphs = "#%@01/\\<>{}";

function Characters({ text }: { text: string }) {
  return text.split(/(\s+)/).map((word, index) =>
    /^\s+$/.test(word) ? (
      <span className="boot-char boot-space" key={index}>
        {word}
      </span>
    ) : (
      <span className="boot-word" key={index}>
        {Array.from(word, (character, offset) => (
          <span className="boot-char" key={offset}>
            {character}
          </span>
        ))}
      </span>
    ),
  );
}

interface Props {
  mode: "full" | "condensed";
  githubStatus: string;
  progress: { settled: number; total: number; fallbacks: number };
  melting: boolean;
  ready: boolean;
  onTyped: (typed: boolean) => void;
  onEnter: () => void;
  onComplete: () => void;
}

export function BootSequence({
  mode,
  githubStatus,
  progress,
  melting,
  ready,
  onTyped,
  onEnter,
  onComplete,
}: Props) {
  const scope = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = scope.current;
    const overlay = box?.closest(".boot");
    if (!box || !overlay) return;
    const select = gsap.utils.selector(box);
    const substitutions = new Map<HTMLElement, string>();
    const condensed = mode === "condensed";
    const speed = condensed ? 1.5 / 4.45 : 1;
    const context = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: () => onTyped(true) });
      const beam = overlay.querySelector(".boot-beam");
      const screen = overlay.querySelector(".boot-screen");

      tl.addLabel("power", 0.1 * speed)
        .fromTo(
          beam,
          { scaleX: 0.08, scaleY: 0.002, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.14 * speed, ease: "power2.out" },
          "power",
        )
        .to(
          beam,
          { scaleY: 1, opacity: 0, duration: 0.34 * speed, ease: "power3.in" },
          "power+=" + 0.15 * speed,
        )
        .to(
          screen,
          { autoAlpha: 1, duration: 0.28 * speed },
          "power+=" + 0.22 * speed,
        )
        .to(
          box,
          { autoAlpha: 1, duration: 0.16 * speed },
          "power+=" + 0.3 * speed,
        );

      tl.addLabel("log", 0.56 * speed);
      const rows = select(".boot-typing");
      rows.forEach((row, index) => {
        const start = (0.56 + index * 0.61 + (drift[index] ?? 0)) * speed;
        const characters = row.querySelectorAll(".boot-char");
        tl.to(
          characters,
          {
            autoAlpha: 1,
            duration: 0.024 * speed,
            stagger: { amount: 0.46 * speed },
            ease: "none",
          },
          start,
        );

        tl.call(() => playSound("key-tick"), [], start + 0.06 * speed);
        const ok = row.querySelector(".boot-ok");
        if (ok) {
          tl.call(() => playSound("boot-ok"), [], start + 0.48 * speed);
          // The whole line flashes once as its OK lands.
          tl.fromTo(
            row,
            { backgroundColor: "rgb(108 246 255 / 16%)" },
            {
              backgroundColor: "rgb(108 246 255 / 0%)",
              duration: 0.28 * speed,
              ease: "power2.out",
              immediateRender: false,
            },
            start + 0.48 * speed,
          );
          tl.fromTo(
            ok,
            { textShadow: "0 0 14px var(--phosphor), 0 0 3px currentColor" },
            {
              textShadow: "0 0 2px var(--phosphor-glow)",
              duration: 0.23 * speed,
              ease: "power2.out",
              immediateRender: false,
            },
            start + 0.48 * speed,
          );
        }
        if (!condensed && (index === 2 || index === 5)) {
          const candidates = Array.from(
            row.querySelectorAll<HTMLElement>(
              ".boot-label .boot-char:not(.boot-space)",
            ),
          );
          const glitchAt = start + 0.51;
          tl.call(
            () => {
              const target = gsap.utils.random(candidates);
              if (!target) return;
              substitutions.set(target, target.textContent ?? "");
              target.textContent = gsap.utils.random(["#", "%", "@", "0", "1"]);
            },
            [],
            glitchAt,
          );
          tl.call(
            () => {
              for (const [target, original] of substitutions)
                target.textContent = original;
              substitutions.clear();
            },
            [],
            glitchAt + 0.05,
          );
        }
      });
      tl.call(() => {}, [], 4.45 * speed);
    }, box);

    return () => {
      context.revert();
      for (const [target, original] of substitutions)
        target.textContent = original;
    };
  }, [mode, onTyped]);

  useLayoutEffect(() => {
    const box = scope.current;
    const overlay = box?.closest(".boot");
    if (!box || !overlay || !melting) return;
    const select = gsap.utils.selector(box);
    const context = gsap.context(() => {
      const letters = select(".boot-char:not(.boot-space)");
      const tl = gsap.timeline({ onComplete });
      if (portraitTransition.enabled) {
        const beam = overlay.querySelector(".boot-beam");
        portraitTransition.assembly = 0;
        tl.fromTo(
          beam,
          { opacity: 0.8, scaleX: 1, scaleY: 0.003 },
          {
            opacity: 0,
            scaleY: 1,
            duration: 0.46,
            ease: "expo.out",
            immediateRender: false,
          },
          0.29,
        );
        tl.to(
          portraitTransition,
          { assembly: 1, duration: 0.86, ease: "power3.out" },
          0.25,
        );
      }
      tl.to(
        heroSignal,
        { handoff: 1, duration: 0.48, ease: "power2.out" },
        0.17,
      );
      tl.to(
        heroSignal,
        { handoff: 0, duration: 0.5, ease: "power2.inOut" },
        0.49,
      );
      tl.to(
        letters,
        {
          y: (index, letter: HTMLElement) =>
            portraitTransition.enabled
              ? innerHeight / 2 - letter.getBoundingClientRect().top
              : 0,
          scaleY: 0.05,
          autoAlpha: 0,
          duration: 0.37,
          ease: "power3.in",
          stagger: { amount: 0.16, from: "edges" },
        },
        0,
      )
        .to(select(".boot-preload"), { opacity: 0, duration: 0.26 }, 0)
        .to(
          overlay.querySelector(".boot-screen"),
          { opacity: 0, duration: 0.73 },
          0.1,
        )
        .to(
          overlay,
          {
            backgroundColor: "transparent",
            duration: 0.77,
            ease: "power2.inOut",
          },
          0.03,
        );
    }, box);
    return () => {
      context.revert();
      portraitTransition.assembly = 1;
    };
  }, [melting, onComplete]);

  useEffect(() => {
    const letters = scope.current?.querySelectorAll<HTMLElement>(
      ".boot-enter .boot-char:not(.boot-space)",
    );
    if (!ready || !letters?.length) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const finals = Array.from(letters, (letter) => letter.textContent ?? "");
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      letters.forEach((letter, i) => {
        letter.textContent =
          step > i * 1.6 + 4
            ? finals[i]
            : scrambleGlyphs[(i * 5 + step * 3) % scrambleGlyphs.length];
      });
      if (step > finals.length * 1.6 + 4) window.clearInterval(timer);
    }, 34);
    return () => {
      window.clearInterval(timer);
      letters.forEach((letter, i) => (letter.textContent = finals[i]));
    };
  }, [ready]);

  const percent = Math.round((progress.settled / progress.total) * 100);
  const rows = [
    ...log,
    { label: "fetching github", dots: 23, result: githubStatus },
  ];

  return (
    <div className="boot-console" ref={scope} data-ready={ready}>
      <div className="boot-log" aria-hidden="true">
        <p className="boot-bios boot-typing">
          <Characters text={bios} />
        </p>
        <ol>
          {rows.map(({ label, dots, result }) => (
            <li className="boot-typing boot-row" key={label}>
              <span className="boot-label">
                <Characters text={`> ${label}`} />
              </span>
              <span className="boot-dots">
                <Characters text={".".repeat(dots)} />
              </span>
              <span
                className={
                  result === "OK" ? "boot-result boot-ok" : "boot-result"
                }
              >
                <Characters text={result} />
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="sr-only">
        <p>{bios}</p>
        <ul>
          {rows.map(({ label, result }) => (
            <li key={label}>
              {label} {result}
            </li>
          ))}
        </ul>
      </div>
      <div className="boot-preload">
        <div className="boot-progress-text">
          <span>&gt; preloading site</span>
          <span>
            {progress.settled}/{progress.total}{" "}
            {progress.fallbacks ? "SETTLED" : "LOADED"} <b>{percent}%</b>
          </span>
        </div>
        <progress
          className="boot-meter"
          aria-label="Site assets"
          aria-valuetext={`${progress.settled} of ${progress.total} assets settled, ${progress.fallbacks} fallbacks`}
          max={progress.total}
          value={progress.settled}
        />
      </div>
      <div className="boot-action" data-ready={ready}>
        <p className="boot-ready" role="status">
          {ready && (
            <>
              <span className="sr-only">SYSTEM READY</span>
              <span aria-hidden="true">
                <Characters text="SYSTEM READY" />
              </span>
            </>
          )}
        </p>
        <button
          className="boot-enter"
          type="button"
          disabled={!ready || melting}
          onClick={onEnter}
          aria-label="Press Enter"
        >
          <span aria-hidden="true">
            <Characters text="[ PRESS ENTER ]" />
          </span>
        </button>
      </div>
    </div>
  );
}
