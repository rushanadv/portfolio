import { setDestructEye } from "./eyeFavicon";
import { gsap } from "./gsap";
import { playSound, setDestructMix, stopDestructCues } from "./audio";

export const destructSignal = {
  age: -1,
  shake: 0,
  rewind: 0,
  warning: false,
  nuke: false,
};
export const destructWorld = ".content-layer, .scene, .hud, body > footer";

const cues = [
  "dnp-hum",
  "dnp-cover",
  "dnp-klaxon",
  "dnp-suck",
  "dnp-explosion",
  "dnp-tinnitus",
  "dnp-chain",
  "dnp-debris",
  "dnp-glass",
  "vo-selfdestruct",
  "vo-told-you",
];
export const destructCues = [...cues, "boot-kick", "ig-sub-drop", "vhs-rewind"];

export function resetDestruct() {
  Object.assign(destructSignal, { age: -1, shake: 0, rewind: 0, nuke: false });
  setDestructEye();
  stopDestructCues(cues);
  setDestructMix("normal");
}

export function createDestructTimeline(
  root: HTMLElement,
  rich: boolean,
  ready: () => void,
) {
  setDestructEye("warning");
  const query = gsap.utils.selector(root);
  const tl = gsap.timeline({ onComplete: ready });
  const now = { value: 0 };
  const world = Array.from(
    document.querySelectorAll<HTMLElement>(destructWorld),
  );
  const hud = document.querySelector(".hud");
  const scene = document.querySelector(".scene");
  tl.to(
    now,
    {
      value: 14,
      duration: 14,
      ease: "none",
      onUpdate: () => {
        destructSignal.age = rich ? now.value : -1;
        const decay = (from: number, span: number) =>
          now.value >= from ? Math.max(0, 1 - (now.value - from) / span) : 0;
        destructSignal.shake = rich
          ? Math.max(decay(3.6, 1.5), decay(6.6, 2.2) * 1.4)
          : 0;
      },
    },
    0,
  )
    .call(() => setDestructMix("duck"), [], 0)
    .call(() => playSound("vo-selfdestruct"), [], 0.14)
    .to(
      query("[data-blackout]"),
      { opacity: rich ? 0.28 : 1, duration: rich ? 0.35 : 1 },
      0,
    );
  if (rich) {
    tl.call(() => playSound("dnp-klaxon"), [], 0)
      .to(query("[data-warning]"), { opacity: 1, duration: 0.2 }, 0)
      .to(
        query("[data-warning]"),
        { rotation: 440, duration: 2.5, ease: "none" },
        0,
      )
      .to(
        hud ? [hud] : [],
        { opacity: 0.48, repeat: 3, yoyo: true, duration: 0.32 },
        0.6,
      )
      .to(
        query("[data-warning]"),
        { scale: 1.25, duration: 2.4, ease: "sine.inOut", yoyo: true },
        0,
      )
      .to(
        Array.from(
          document.querySelectorAll<HTMLElement>(".hud a, .hud button"),
        ),
        {
          y: () => innerHeight * 0.9,
          rotation: (i: number) => (i % 2 ? 40 : -55),
          opacity: 0,
          duration: 0.9,
          ease: "power3.in",
          stagger: 0.12,
        },
        1.1,
      )
      .call(() => playSound("dnp-suck"), [], 2.5)
      .to(query("[data-warning]"), { opacity: 0, duration: 0.3 }, 2.5)
      .to(
        world,
        {
          scale: 0.002,
          rotation: 12,
          transformOrigin: (_: number, element: HTMLElement) => {
            const { left, top } = element.getBoundingClientRect();
            return (
              innerWidth / 2 - left + "px " + (innerHeight / 2 - top) + "px"
            );
          },
          opacity: 0,
          duration: 0.8,
          ease: "expo.in",
        },
        2.5,
      )
      .to(
        query("[data-hot-point]"),
        { opacity: 1, scale: 1, duration: 0.18 },
        3.12,
      )
      .set(query("[data-hot-point]"), { opacity: 0 }, 3.6)
      .call(() => setDestructMix("silence"), [], 3.3)
      .call(
        () => {
          setDestructEye("crossed");
          setDestructMix("blast");
          playSound("dnp-explosion");
          playSound("ig-sub-drop");
          if (matchMedia("(pointer: coarse)").matches)
            navigator.vibrate?.([400, 100, 600]);
        },
        [],
        3.6,
      )
      .set(scene ? [scene] : [], { scale: 1, rotation: 0, opacity: 1 }, 3.6)
      .fromTo(
        scene ? [scene] : [],
        { x: 15, y: -8 },
        {
          x: 0,
          y: 0,
          duration: 0.85,
          ease: "elastic.out(1,.18)",
          immediateRender: false,
        },
        3.6,
      )
      .set(query("[data-flash]"), { opacity: 0.95 }, 3.6)
      .to(
        query("[data-flash]"),
        { opacity: 0, duration: 0.28, ease: "power3.out" },
        3.66,
      )
      .fromTo(
        query("[data-ring]"),
        { opacity: 0.9, scale: 0.1 },
        {
          opacity: 0,
          scale: destructSignal.nuke ? 44 : 26,
          duration: 1.1,
          ease: "expo.out",
          stagger: 0.15,
        },
        3.61,
      )
      .call(() => playSound("dnp-glass"), [], 3.7)
      .fromTo(
        query("[data-crack] path"),
        { strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          duration: 0.35,
          ease: "power4.out",
          stagger: 0.012,
        },
        3.63,
      )
      .set(query("[data-crack]"), { opacity: 1 }, 3.63)
      .to(
        query("[data-crack]"),
        { opacity: 0, y: innerHeight * 0.4, duration: 1.2, ease: "power2.in" },
        5.4,
      )
      .fromTo(
        query("[data-fireball]"),
        { opacity: 0, scale: 0.2, y: 0 },
        { opacity: 0.95, scale: 1.4, duration: 0.6, ease: "expo.out" },
        3.66,
      )
      .to(
        query("[data-fireball]"),
        {
          y: -innerHeight * 0.28,
          scale: 2.1,
          opacity: 0,
          duration: 2.6,
          ease: "power2.out",
        },
        4.3,
      )
      .fromTo(
        query("[data-stem]"),
        { opacity: 0, scaleY: 0, transformOrigin: "50% 100%" },
        { opacity: 0.85, scaleY: 1, duration: 1.1, ease: "expo.out" },
        3.7,
      )
      .to(
        query("[data-stem]"),
        { opacity: 0, duration: 2, ease: "power1.in" },
        5.2,
      )
      .to(query("[data-blackout]"), { opacity: 1, duration: 0.8 }, 4.3)
      .call(() => playSound("dnp-debris"), [], 4.4)
      // Chain reaction: a second, bigger blast.
      .call(
        () => {
          setDestructMix("blast");
          playSound("dnp-chain");
          playSound("dnp-explosion");
          if (matchMedia("(pointer: coarse)").matches)
            navigator.vibrate?.([300, 80, 300, 80, 700]);
        },
        [],
        6.6,
      )
      .set(query("[data-flash]"), { opacity: 1 }, 6.6)
      .to(
        query("[data-flash]"),
        { opacity: 0, duration: 0.5, ease: "power3.out" },
        6.68,
      )
      .fromTo(
        query("[data-ring]"),
        { opacity: 0.9, scale: 0.1 },
        {
          opacity: 0,
          scale: destructSignal.nuke ? 56 : 38,
          duration: 1.3,
          ease: "expo.out",
          stagger: 0.12,
        },
        6.62,
      )
      .fromTo(
        query("[data-fireball]"),
        { opacity: 0, scale: 0.3, y: 0 },
        { opacity: 1, scale: 2.4, duration: 0.7, ease: "expo.out" },
        6.66,
      )
      .to(
        query("[data-fireball]"),
        { y: -innerHeight * 0.22, scale: 3.2, opacity: 0, duration: 2.2 },
        7.4,
      )
      .call(
        () => {
          setDestructMix("muffled");
          playSound("dnp-tinnitus");
        },
        [],
        8.2,
      );
    query("[data-count]").forEach((node, i) => {
      const cueAt = 0.62 + i * 0.61;
      tl.call(() => playSound("boot-kick"), [], cueAt)
        .fromTo(
          world,
          { x: 3 + i * 5 },
          {
            x: 0,
            duration: 0.32,
            ease: "elastic.out(1,.22)",
            immediateRender: false,
          },
          cueAt,
        )
        .fromTo(
          node,
          { opacity: 0, scale: 1.8 },
          { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(1.8)" },
          cueAt,
        )
        .to(node, { opacity: 0, scale: 0.9, duration: 0.19 }, cueAt + 0.36);
    });
    query("[data-debris]").forEach((node, i) => {
      const angle = i * 2.39996;
      tl.fromTo(
        node,
        { opacity: 1, x: 0, y: 0, scale: 0.3 },
        {
          x: Math.cos(angle) * innerWidth * 0.74,
          y: Math.sin(angle) * innerHeight * 0.74,
          rotateX: 165 + i * 19,
          rotateY: -110 - i * 21,
          rotation: i * 28,
          scale: 3,
          opacity: 0,
          duration: 1.55 + (i % 3) * 0.12,
          ease: "expo.out",
          immediateRender: false,
        },
        3.65 + i * 0.018,
      );
    });
  }
  if (rich) {
    query("[data-debris]").forEach((node, i) => {
      const angle = i * 2.39996 + 1.1;
      tl.fromTo(
        node,
        { opacity: 1, x: 0, y: 0, scale: 0.4 },
        {
          x: Math.cos(angle) * innerWidth * 0.95,
          y: Math.sin(angle) * innerHeight * 0.95,
          rotateX: -140 - i * 17,
          rotateY: 120 + i * 23,
          rotation: -i * 31,
          scale: 3.6,
          opacity: 0,
          duration: 1.9 + (i % 3) * 0.15,
          ease: "expo.out",
          immediateRender: false,
        },
        6.65 + i * 0.022,
      );
    });
  }
  if (rich)
    tl.fromTo(
      query("[data-smoke]"),
      { opacity: 0, scale: 0.45 },
      {
        opacity: 0.78,
        scale: 1.35,
        duration: 2.5,
        ease: "expo.out",
        immediateRender: false,
      },
      4.2,
    );
  const aftermath = rich ? 9.6 : 1.15;
  if (!rich) tl.call(() => setDestructEye("crossed"), [], aftermath);
  const typed = { duration: 0.025, stagger: 0.074 };
  const pressedLetters = query("[data-pressed-line] [data-letter]");
  tl.set(
    query("[data-aftermath]"),
    { visibility: "visible" },
    aftermath,
  ).fromTo(
    query("[data-letter]"),
    { opacity: 0 },
    { opacity: 1, ...typed },
    aftermath,
  );
  const last = query("[data-letter]").indexOf(pressedLetters.at(-1)!);
  if (last >= 0)
    tl.call(
      () => playSound("vo-told-you"),
      [],
      aftermath + last * typed.stagger + typed.duration,
    );
  if (!rich) tl.timeScale(1.7);
  return tl;
}
