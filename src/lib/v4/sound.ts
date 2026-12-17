"use client";

import { Howl, Howler } from "howler";
import { dots } from "@/lib/dots/api";
import { useV4, v4Signal } from "./store";

/**
 * v4 sound: a quiet ambient bed and soft UI cues, gated to max one sound
 * every 80ms. Everything stays silent until the visitor chooses sound.
 */
const files = (id: string) => [`/sounds/${id}.webm`, `/sounds/${id}.mp3`];
let bed: Howl | undefined;
let tick: Howl | undefined;
let blip: Howl | undefined;
let whoosh: Howl | undefined;
let click: Howl | undefined;
let ding: Howl | undefined;
let enabled = false;
const cueGap = 80;
let lastCue = -Infinity;
let queuedSuccess = 0;

function load() {
  bed ??= new Howl({ src: files("ambient-bed"), loop: true, volume: 0 });
  tick ??= new Howl({ src: files("lens-tick"), volume: 0.045 });
  blip ??= new Howl({ src: files("section-blip"), volume: 0.07 });
  whoosh ??= new Howl({ src: files("scroll-whoosh"), volume: 0.055 });
  click ??= new Howl({
    src: files("ui"),
    volume: 0.055,
    // The first ui-click slice in the existing UI sprite.
    sprite: { click: [2940, 125.146] },
  });
  ding ??= new Howl({ src: files("achievement-ding"), volume: 0.085 });
}

function playCue(cue: Howl | undefined, rate = 1, sprite?: string) {
  if (!enabled || document.hidden || queuedSuccess || cue?.state() !== "loaded")
    return;
  const now = performance.now();
  if (now - lastCue < cueGap) return;
  lastCue = now;
  const id = cue.play(sprite);
  cue.rate(rate, id);
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem("v4-sound", on ? "1" : "0");
  } catch {}
  if (on) {
    load();
    Howler.mute(false);
    if (bed && !bed.playing()) bed.play();
    bed?.fade(bed.volume(), 0.16, 1400);
  } else {
    setPullSound(0);
    window.clearTimeout(pullBlip);
    window.clearTimeout(queuedSuccess);
    queuedSuccess = 0;
    for (const cue of [tick, blip, whoosh, click, ding]) cue?.stop();
    if (bed?.playing()) {
      bed.fade(bed.volume(), 0, 500);
      window.setTimeout(() => {
        if (!enabled) bed?.pause();
      }, 520);
    }
  }
}

export function storedSound(): boolean | null {
  try {
    const value = localStorage.getItem("v4-sound");
    return value === null ? null : value === "1";
  } catch {
    return null;
  }
}

export function playTick() {
  playCue(tick, 0.92 + Math.random() * 0.16);
}

export function playBlip() {
  playCue(blip);
}

export function playWhoosh(entering: boolean) {
  playCue(whoosh, entering ? 1.06 : 0.84);
}

export function playClick() {
  playCue(click, 0.96 + Math.random() * 0.08, "click");
}

export function playSuccess() {
  if (
    !enabled ||
    document.hidden ||
    queuedSuccess ||
    ding?.state() !== "loaded"
  )
    return;
  const wait = cueGap - (performance.now() - lastCue);
  if (wait <= 0) {
    playCue(ding);
    return;
  }
  // Reserve the next slot when the same action already played a cue.
  queuedSuccess = window.setTimeout(() => {
    queuedSuccess = 0;
    playCue(ding);
  }, Math.ceil(wait));
}

export function bindParticleSound() {
  let soundedInSection = false;
  const unsubscribeSection = useV4.subscribe((state, previous) => {
    if (state.section !== previous.section) soundedInSection = false;
  });
  const unsubscribeBurst = dots.on("burst", () => playCue(blip, 0.76));
  const unsubscribeMorph = dots.on("morph", ({ crossesSection }) => {
    if (!crossesSection || soundedInSection) return;
    soundedInSection = true;
    playWhoosh(v4Signal.velocity >= 0);
  });
  const unsubscribeFormed = dots.on("formed", playTick);
  window.addEventListener("signal:chaos-climax", playSuccess);
  return () => {
    unsubscribeSection();
    unsubscribeBurst();
    unsubscribeMorph();
    unsubscribeFormed();
    window.removeEventListener("signal:chaos-climax", playSuccess);
    window.clearTimeout(queuedSuccess);
    queuedSuccess = 0;
  };
}

export function bindSoundVisibility() {
  const onVisibility = () => {
    if (!enabled || !bed) return;
    if (document.hidden) {
      setPullSound(0);
      window.clearTimeout(pullBlip);
      bed.fade(bed.volume(), 0, 300);
    } else bed.fade(bed.volume(), 0.16, 900);
  };
  document.addEventListener("visibilitychange", onVisibility);
  return () => document.removeEventListener("visibilitychange", onVisibility);
}

let pullWhoosh: number | undefined;
let pullVolume = 0;
let pullBlip = 0;

export function setPullSound(progress: number) {
  if (!whoosh) return;
  if (!enabled || document.hidden || progress < 0.025) {
    if (pullWhoosh === undefined) return;
    const id = pullWhoosh;
    pullWhoosh = undefined;
    if (enabled && !document.hidden) {
      whoosh.loop(false, id);
      whoosh.fade(pullVolume, 0, 85, id);
    } else {
      whoosh.stop(id);
    }
    return;
  }
  if (pullWhoosh === undefined) {
    const now = performance.now();
    if (whoosh.state() !== "loaded" || now - lastCue < cueGap) return;
    lastCue = now;
    pullWhoosh = whoosh.play();
    whoosh.loop(true, pullWhoosh);
  }
  pullVolume = Math.min(0.055, progress * 0.13);
  whoosh.rate(0.72 + Math.min(0.5, progress), pullWhoosh);
  whoosh.volume(pullVolume, pullWhoosh);
}

export function playPullCommit() {
  setPullSound(0);
  if (!enabled || document.hidden) return;
  window.clearTimeout(pullBlip);
  const wait = Math.max(0, cueGap - (performance.now() - lastCue));
  if (wait === 0) playBlip();
  else pullBlip = window.setTimeout(playBlip, Math.ceil(wait));
}
