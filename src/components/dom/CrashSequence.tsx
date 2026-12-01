import { useLayoutEffect, useRef } from "react";
import { site } from "@/content/site";
import { playSound, playVoice, setCrashAudio } from "@/lib/audio";
import { gsap } from "@/lib/gsap";
import { heroSignal, resetHeroSignal } from "@/lib/heroSignal";

export function CrashSequence({ onComplete }: { onComplete: () => void }) {
  const scope = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = scope.current;
    const report = root?.querySelector(".crash-report");
    const dark = root?.querySelector(".crash-blackout");
    const fallback = document.querySelector(".scene-fallback pre");
    if (!root || !report || !dark) return;

    setCrashAudio(true);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        onComplete: () => {
          resetHeroSignal();
          heroSignal.rebooted = true;
          onComplete();
        },
      });
      const log = gsap.utils.toArray<HTMLElement>(".crash-line");

      timeline.call(
        () => {
          playSound("crash-alarm");
          playVoice("voice-crash");
        },
        [],
        0.018,
      );
      timeline.to(heroSignal, { alert: 1, duration: 0.86, ease: "none" }, 0);
      log.forEach((row, index) => {
        timeline.to(
          row.querySelectorAll(".crash-letter"),
          {
            autoAlpha: 1,
            duration: 0.016,
            stagger: { amount: 0.3 },
            ease: "none",
          },
          0.08 + index * 0.32,
        );
      });

      if (fallback) {
        timeline.to(
          fallback,
          { scaleY: 0.007, duration: 0.35, ease: "power3.in" },
          1.28,
        );
        timeline.to(
          fallback,
          { scaleX: 0.004, duration: 0.22, ease: "power3.in" },
          1.58,
        );
      }
      timeline
        .addLabel("tear", 0.75)
        .call(() => playSound("glitch-burst"), [], "tear")
        .to(
          heroSignal,
          { tear: 0.87, duration: 0.4, ease: "power2.in" },
          "tear",
        )
        .to(
          report,
          { x: -12, skewX: 5, duration: 0.055, repeat: 6, yoyo: true },
          "tear+=0.25",
        )
        .to(report, { autoAlpha: 0, duration: 0.22 }, 1.22)
        .addLabel("collapse", 1.28)
        .to(
          heroSignal,
          { screenY: 0.006, tear: 0.1, duration: 0.35, ease: "power3.in" },
          "collapse",
        )
        .to(
          heroSignal,
          { screenX: 0.004, tear: 0, duration: 0.22, ease: "power3.in" },
          1.58,
        )
        .call(() => playSound("crt-off"), [], 1.28)
        .set(heroSignal, { blackout: 1 }, 1.82)
        .set(dark, { autoAlpha: 1 }, 1.82)
        .to(heroSignal, { blackout: 1, duration: 0.35 }, 1.82);
    }, root);
    return () => {
      context.revert();
      setCrashAudio(false);
      resetHeroSignal();
    };
  }, [onComplete]);

  return (
    <div className="crash-sequence" ref={scope}>
      <div
        className="crash-report"
        role="status"
        aria-label={site.crashLog.join(". ")}
      >
        {site.crashLog.map((line) => (
          <p className="crash-line" key={line} aria-hidden="true">
            {line.split(" ").map((word, index) => (
              <span className="crash-word" key={index}>
                {Array.from(word, (char, offset) => (
                  <span className="crash-letter" key={offset}>
                    {char}
                  </span>
                ))}{" "}
              </span>
            ))}
          </p>
        ))}
      </div>
      <div className="crash-blackout" aria-hidden="true" />
    </div>
  );
}
