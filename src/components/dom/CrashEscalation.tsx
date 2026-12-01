import { site } from "@/content/site";
import { gsap } from "@/lib/gsap";
import { playSound, rampCrashAudio, playCrashDing } from "@/lib/audio";
import styles from "./crashEscalation.module.css";

import { crashEscalation } from "@/lib/crashSignal";
export const crashEndingAt = 3.3;
const orders = Array.from({ length: 43 }, (_, index) => index);

export function resetEscalation() {
  Object.assign(crashEscalation, { freeze: false, heat: 0, phase: 0 });
}

export function appendCrashEscalation(
  tl: gsap.core.Timeline,
  root: HTMLElement,
) {
  const windows = root.querySelectorAll("[data-crash-window]");
  const flood = root.querySelector("[data-crash-flood]");
  const bsod = root.querySelector("[data-crash-bsod]");
  const layer = root.querySelector("[data-crash-escalation]");
  tl.set(crashEscalation, { freeze: true }, 0)
    .set(crashEscalation, { freeze: false }, 0.05)
    .call(
      () => {
        rampCrashAudio();
        playSound("crash-tapestop");
      },
      [],
      0.05,
    )
    .fromTo(
      layer,
      { x: 6 },
      { x: 0, duration: 0.18, ease: "power3.out" },
      0.05,
    );
  windows.forEach((window, index) => {
    const at =
      0.4 + (1.39 * (1 - Math.exp(-index / 11))) / (1 - Math.exp(-42 / 11));
    tl.set(window, { visibility: "visible" }, at);
    tl.call(() => playCrashDing(index), [], at);
  });
  tl.set(windows, { visibility: "hidden" }, 1.8)
    .set(flood, { visibility: "visible" }, 1.8)
    .fromTo(
      flood,
      { yPercent: 0 },
      { yPercent: -54, duration: 1, ease: "none" },
      1.8,
    )
    .fromTo(
      crashEscalation,
      { heat: 1, phase: 0 },
      { heat: 0.22, phase: 1, duration: 1, ease: "none" },
      1.8,
    )
    .call(
      () => {
        playSound("crash-meltdown");
        playSound("crash-alarm");
      },
      [],
      1.8,
    )
    .set(crashEscalation, { heat: 0 }, 2.8)
    .set(flood, { visibility: "hidden" }, 2.8)
    .set(bsod, { visibility: "visible" }, 2.8)
    .call(() => playSound("crash-bsod"), [], 2.8)
    .set([layer, bsod], { visibility: "hidden" }, crashEndingAt);
}

export function CrashEscalation() {
  return (
    <div className={styles.layer} data-crash-escalation aria-hidden="true">
      {orders.map((i) => (
        <div
          className={styles.window}
          data-crash-window
          key={i}
          style={{
            left: `${(i * 6.8) % 78}%`,
            top: `${(i * 5.7) % 83}%`,
          }}
        >
          <strong>┌─ SIGNAL.EXE — FATAL ─┐</strong>
          <p>{site.crashLog[i % site.crashLog.length]}</p>
        </div>
      ))}
      <div className={styles.flood} data-crash-flood>
        {orders.map((i) => (
          <p key={i}>
            0x{(Math.imul(i + 17, 2654435761) >>> 0).toString(16).toUpperCase()}{" "}
            &gt; {site.crashLog[i % site.crashLog.length]}
          </p>
        ))}
      </div>
      <div className={styles.bsod} data-crash-bsod>
        <span>:( SIGNAL_TOO_POWERFUL</span>
        <small>0xC0FFEE</small>
      </div>
    </div>
  );
}
