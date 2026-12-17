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

/** Tap the master bus for metering without adding a second output path. */
export function createSoundAnalyser() {
  if (!Howler.usingWebAudio || !Howler.ctx || !Howler.masterGain) return null;
  const master = Howler.masterGain;
  const analyser = Howler.ctx.createAnalyser();
  analyser.fftSize = 256;
  master.connect(analyser);
  return { analyser, disconnect: () => master.disconnect(analyser) };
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
    if (document.hidden) bed.fade(bed.volume(), 0, 300);
    else bed.fade(bed.volume(), 0.16, 900);
  };
  document.addEventListener("visibilitychange", onVisibility);
  return () => document.removeEventListener("visibilitychange", onVisibility);
}
