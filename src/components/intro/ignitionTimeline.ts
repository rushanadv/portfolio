import { gsap } from "@/lib/gsap";
import { playSound, playVoiceOnce, setIgnitionAudio } from "@/lib/audio";
import { heroSignal } from "@/lib/heroSignal";

export const ignition = {
  active: false,
  travel: 0,
  forming: 1,
  eyes: 1,
  pulse: 0,
  shake: 0,
};

export function ignitionTimeline(
  root: HTMLElement,
  short: boolean,
  complete: () => void,
) {
  const tl = gsap.timeline({ paused: true, onComplete: complete });
  const find = (selector: string) => root.querySelectorAll(selector);
  const letters = find(".ignition-letter");
  const pulse = () => {
    ignition.pulse++;
  };
  tl.set(
    find(
      ".ignition-beam,.ignition-heart,.ignition-name,.ignition-tag,.ignition-link",
    ),
    { autoAlpha: 0 },
  );
  const chrome =
    root.parentElement?.querySelectorAll(".gate-collapse-ui") ?? [];
  if (short && chrome.length)
    tl.to(chrome, { autoAlpha: 0, duration: 0.18 }, 0);
  if (!short) {
    tl.set(root, { backgroundColor: "transparent" }, 0)
      .to(
        chrome,
        { scaleY: 0.015, autoAlpha: 0, duration: 0.32, ease: "expo.in" },
        0,
      )
      .to(heroSignal, { screenY: 0.011, duration: 0.32, ease: "expo.in" }, 0)
      .to(heroSignal, { screenX: 0.004, duration: 0.24, ease: "expo.in" }, 0.31)
      .fromTo(
        find(".ignition-beam"),
        { autoAlpha: 1, scaleX: 1 },
        {
          autoAlpha: 0,
          scaleX: 0.004,
          duration: 0.24,
          ease: "expo.in",
          immediateRender: false,
        },
        0.31,
      )
      .set(root, { backgroundColor: "var(--background)" }, 0.56)
      .set(ignition, { forming: 0, eyes: 0 }, 0.56)
      .set(heroSignal, { screenX: 1, screenY: 1 }, 0.56)
      .call(
        () => {
          setIgnitionAudio(false);
          playSound("ig-sub-drop");
        },
        [],
        0.83,
      )
      .fromTo(
        find(".ignition-heart"),
        { autoAlpha: 0, scale: 0.3 },
        { autoAlpha: 1, scale: 1.5, duration: 0.22, ease: "expo.out" },
        0.72,
      )
      .call(
        () => {
          playSound("ig-heartbeat");
          pulse();
          playVoiceOnce("vo-detected", "voice-boot");
        },
        [],
        1.02,
      )
      .call(pulse, [], 1.72)
      .to(
        find(".ignition-heart"),
        { scale: 12, autoAlpha: 0, duration: 0.59, ease: "expo.in" },
        1.72,
      )
      .call(
        () => {
          playSound("ig-hyperspace", "tunnel-whoosh");
          playVoiceOnce("vo-decrypt");
        },
        [],
        2.2,
      )
      .to(ignition, { travel: 1, duration: 2.8, ease: "expo.in" }, 2.2)
      .to(root, { backgroundColor: "rgba(5,6,7,0)", duration: 0.65 }, 2.2)
      .set(find(".ignition-flash"), { opacity: 0.88 }, 5)
      .to(find(".ignition-flash"), { opacity: 0, duration: 0.075 }, 5.045)
      .set(ignition, { travel: 0 }, 5.08)
      .set(find(".ignition-name"), { autoAlpha: 1 }, 5.11)
      .fromTo(
        letters,
        { yPercent: -110, scale: 2.1, opacity: 0 },
        {
          yPercent: 0,
          scale: 1,
          opacity: 1,
          stagger: 0.043,
          duration: 0.48,
          ease: "back.out(1.5)",
        },
        5.14,
      );
    letters.forEach((_, index) =>
      tl.call(
        () => {
          ignition.shake = performance.now();
          playSound("ig-impact", "key-tick", 0.82 + index * 0.032);
        },
        [],
        5.28 + index * 0.043,
      ),
    );
    tl.to(
      find(".ignition-name"),
      { autoAlpha: 0, scale: 1.28, filter: "blur(8px)", duration: 0.41 },
      6.51,
    )
      .fromTo(
        find(".ignition-tag"),
        { autoAlpha: 0, letterSpacing: ".5em" },
        {
          autoAlpha: 1,
          letterSpacing: ".01em",
          duration: 0.56,
          ease: "expo.out",
        },
        6.68,
      )
      .to(
        find(".ignition-tag"),
        { autoAlpha: 0, scale: 0.72, duration: 0.62, ease: "power3.in" },
        7.48,
      );
  }
  const face = short ? 0 : 7.5;
  tl.set(ignition, { forming: 0, eyes: 0 }, face)
    .to(
      root,
      { backgroundColor: "rgba(5,6,7,0)", duration: short ? 0.45 : 1 },
      face,
    )
    .to(
      ignition,
      { forming: 1, duration: short ? 1.3 : 2.9, ease: "power3.inOut" },
      face,
    )
    .to(
      ignition,
      { eyes: 1, duration: 0.3, ease: "power2.inOut" },
      face + (short ? 0.92 : 2.13),
    )
    .call(
      () => {
        setIgnitionAudio(false);
        playVoiceOnce("vo-hey");
      },
      [],
      face + 0.8,
    )
    .fromTo(
      find(".ignition-link"),
      { autoAlpha: 0, clipPath: "inset(0 100% 0 0)" },
      {
        autoAlpha: 1,
        clipPath: "inset(0 0% 0 0)",
        duration: 0.58,
        ease: "expo.out",
      },
      short ? 1.48 : 10.52,
    )
    .to(root, { opacity: 0, duration: 0.3 }, short ? 2.2 : 11.7);
  return tl;
}

export function clearIgnition() {
  Object.assign(ignition, {
    active: false,
    travel: 0,
    forming: 1,
    eyes: 1,
    shake: 0,
  });
  heroSignal.screenX = heroSignal.screenY = 1;
}
