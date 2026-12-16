"use client";

import { Howl, Howler } from "howler";

/**
 * v4 sound: a quiet ambient bed and two soft UI cues. Everything stays silent
 * until the visitor chooses "Enter with sound".
 */
const files = (id: string) => [`/sounds/${id}.webm`, `/sounds/${id}.mp3`];
let bed: Howl | undefined;
let tick: Howl | undefined;
let blip: Howl | undefined;
let enabled = false;
let lastTick = 0;

function load() {
  bed ??= new Howl({ src: files("ambient-bed"), loop: true, volume: 0 });
  tick ??= new Howl({ src: files("lens-tick"), volume: 0.05 });
  blip ??= new Howl({ src: files("section-blip"), volume: 0.08 });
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
  if (!enabled) return;
  const now = performance.now();
  if (now - lastTick < 70) return;
  lastTick = now;
  tick?.rate(0.92 + Math.random() * 0.16);
  tick?.play();
}

export function playBlip() {
  if (enabled) blip?.play();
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
