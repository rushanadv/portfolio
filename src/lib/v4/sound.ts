"use client";

import { Howl, Howler } from "howler";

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
let lastCue = 0;

function load() {
  bed ??= new Howl({ src: files("ambient-bed"), loop: true, volume: 0 });
  tick ??= new Howl({ src: files("lens-tick"), volume: 0.045 });
  blip ??= new Howl({ src: files("section-blip"), volume: 0.07 });
  whoosh ??= new Howl({ src: files("scroll-whoosh"), volume: 0.055 });
  click ??= new Howl({ src: files("ui"), volume: 0.055 });
  ding ??= new Howl({ src: files("achievement-ding"), volume: 0.085 });
}

function canPlay(cooldown = 80) {
  if (!enabled) return false;
  const now = performance.now();
  if (now - lastCue < cooldown) return false;
  lastCue = now;
  return true;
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
  } else if (bed?.playing()) {
    bed.fade(bed.volume(), 0, 500);
    window.setTimeout(() => {
      if (!enabled) bed?.pause();
    }, 520);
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
  if (!canPlay()) return;
  tick?.rate(0.92 + Math.random() * 0.16);
  tick?.play();
}

export function playBlip() {
  if (!canPlay()) return;
  blip?.play();
}

export function playWhoosh(entering: boolean) {
  if (!canPlay()) return;
  whoosh?.rate(entering ? 1.06 : 0.84);
  whoosh?.play();
}

export function playClick() {
  if (!canPlay()) return;
  click?.rate(0.96 + Math.random() * 0.08);
  click?.play();
}

export function playSuccess() {
  if (!canPlay(0)) return;
  ding?.play();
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
