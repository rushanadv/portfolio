import { Howl, Howler } from "howler";
import { useSiteStore } from "@/store/useSiteStore";
import type { AudioAsset, AudioManifest } from "./audioManifest";

type Caption = { text: string; duration: number } | null;
const captionListeners = new Set<(caption: Caption) => void>();
const tracks = new Map<string, Howl>();
let manifest: AudioManifest | null = null;
let loading: Promise<AudioManifest | null> | undefined;
let unlocked = false;
let music: { howl: Howl; id: number }[] = [];
let voice: { howl: Howl; id: number } | null = null;
let captionTimeout: number | undefined;
let progress = 0;
let bedFilter: BiquadFilterNode | undefined;
const effectTimes = new Map<string, number>();

export function subscribeCaptions(listener: (caption: Caption) => void) {
  captionListeners.add(listener);
  return () => {
    captionListeners.delete(listener);
  };
}

function caption(value: Caption) {
  clearTimeout(captionTimeout);
  captionListeners.forEach((listener) => listener(value));
  if (value)
    captionTimeout = window.setTimeout(
      () => caption(null),
      value.duration * 1000 + 450,
    );
}

function readManifest() {
  loading ??= fetch("/sounds/manifest.json", {
    signal: AbortSignal.timeout(5000),
  })
    .then(async (response) =>
      response.ok ? ((await response.json()) as AudioManifest) : null,
    )
    .then((assets) => (manifest = assets))
    .catch(() => null);
  return loading;
}

function track(asset: AudioAsset) {
  const key = asset.files[0];
  let howl = tracks.get(key);
  if (!howl) {
    const sprite: Record<string, [number, number]> = {};
    if (asset.sprite && manifest) {
      for (const [id, entry] of Object.entries(manifest.sounds)) {
        if (entry.files[0] === key)
          entry.sprite?.forEach((range, i) => {
            sprite[`${id}-${i}`] = range;
          });
      }
    }
    howl = new Howl({
      src: asset.files,
      format: ["webm", "mp3"],
      sprite,
      loop: asset.loop,
      preload: true,
    });
    tracks.set(key, howl);
  }
  return howl;
}

function preload(howl: Howl) {
  if (howl.state() === "loaded") return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const settle = (success: boolean) => {
      clearTimeout(timer);
      howl.off("load", loaded);
      howl.off("loaderror", failed);
      resolve(success);
    };
    const loaded = () => settle(true);
    const failed = () => settle(false);
    const timer = window.setTimeout(failed, 6500);
    howl.once("load", loaded);
    howl.once("loaderror", failed);
    if (howl.state() === "unloaded") howl.load();
  });
}

const crashSounds = ["crt-off", "crash-alarm", "glitch-burst", "voice-crash"];

const bootSounds = [
  "crt-on",
  "key-tick",
  "ui-click",
  "ui-hover",
  "boot-ok",
  "voice-boot",
];
export async function preloadBootAudio() {
  const assets = await readManifest();
  if (!assets) return false;
  const sounds = bootSounds.map((id) => assets.sounds[id]);
  const loaded = await Promise.all(
    [...new Set(sounds.filter(Boolean).map(track))].map(preload),
  );
  return sounds.every(Boolean) && loaded.every(Boolean);
}

function audible() {
  return unlocked && useSiteStore.getState().soundOn && !document.hidden;
}

export function setSoundPreference(enabled: boolean) {
  useSiteStore.getState().setSound(enabled);
  try {
    localStorage.setItem("signal-sound", enabled ? "on" : "off");
  } catch {}
  if (enabled) {
    unlocked = true;
    void Howler.ctx?.resume().catch(() => {});
  }
  Howler.mute(!audible());
  if (!enabled) stopCue();
  if (enabled && useSiteStore.getState().introState === "live")
    void startAmbient();
}

export function prepareCrashAudio() {
  if (!audible()) return;
  void readManifest().then((assets) => {
    if (!audible()) return;
    for (const id of crashSounds) {
      const sound = assets?.sounds[id];
      if (sound) track(sound);
    }
  });
}

export function enableBootSound() {
  let preference: string | null = null;
  try {
    preference = localStorage.getItem("signal-sound");
  } catch {}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!(preference === "on" || (preference === null && !reduced))) return;
  setSoundPreference(true);
  playSound("crt-on");
  playVoice("voice-boot");
}

export function playSound(id: string) {
  if (!audible()) return;
  const isEarly = bootSounds.includes(id);
  if (
    !isEarly &&
    useSiteStore.getState().introState !== "live" &&
    !crashSounds.includes(id)
  )
    return;
  const now = performance.now();
  if (
    now - (effectTimes.get(id) ?? -Infinity) <
    (id === "stack-thud" ? 90 : 42)
  )
    return;
  effectTimes.set(id, now);
  function play(assets: AudioManifest | null) {
    if (!audible()) return;
    const asset = assets?.sounds[id];
    if (!asset) return;
    const howl = track(asset);
    const random = id === "key-tick" || id === "stack-thud";
    const index = random
      ? Math.floor(Math.random() * (asset.sprite?.length ?? 1))
      : 0;
    const sound = asset.sprite ? howl.play(`${id}-${index}`) : howl.play();
    howl.volume(asset.volume, sound);
    if (random) howl.rate(0.94 + Math.random() * 0.12, sound);
    if (asset.subtitle) {
      const text = asset.subtitle;
      if (voice) voice.howl.stop(voice.id);
      voice = { howl, id: sound };
      const finish = () => {
        if (voice?.id !== sound || voice.howl !== howl) return;
        voice = null;
        mix();
      };
      howl.once(
        "play",
        () => {
          if (!audible() || voice?.id !== sound) return;
          caption({ text, duration: asset.duration });
          mix();
        },
        sound,
      );
      howl.once("end", finish, sound);
      howl.once("playerror", finish, sound);
      howl.once("loaderror", finish, sound);
    }
  }
  if (manifest) play(manifest);
  else void readManifest().then(play);
}

export function playVoice(
  id: "voice-boot" | "voice-crash" | "voice-hire-me" | "voice-god-mode",
) {
  playSound(id);
}

function mix() {
  if (bedFilter && Howler.ctx) {
    bedFilter.frequency.setTargetAtTime(
      300 + 5100 * progress ** 1.35,
      Howler.ctx.currentTime,
      0.18,
    );
  }
  const dip = voice ? 0.34 : 1;
  const blend = Math.min(1, progress * 1.55 + 0.22);
  for (const [i, entry] of music.entries()) {
    const asset = manifest?.sounds[i === 0 ? "hum-loop" : "ambient-bed"];
    if (!asset) continue;
    const volume =
      asset.volume * (i === 0 ? Math.sqrt(1 - blend) : Math.sqrt(blend)) * dip;
    if (voice || Math.abs(readVolume(entry.howl, entry.id) - volume) > 0.035) {
      // Gain ramps on the Howler loop instances keep the mix quiet under voice.
      entry.howl.fade(
        readVolume(entry.howl, entry.id),
        volume,
        voice ? 170 : 420,
        entry.id,
      );
    }
  }
}

// Howler accepts the sound ID as its single argument when reading instance volume.
const readVolume = (howl: Howl, id: number) =>
  (howl.volume as unknown as (id: number) => number).call(howl, id);

export function setAudioProgress(value: number) {
  if (Math.abs(value - progress) < 0.018) return;
  progress = Math.max(0, Math.min(1, value));
  mix();
}

function patchBedFilter(howl: Howl, id: number) {
  const ctx = Howler.ctx;
  if (!ctx || !Howler.usingWebAudio) return;
  // Howler exposes the master output but has no per-track filter hook. Re-route
  // only the ambient bed's gain node and leave other sounds on its master bus.
  const node = (
    howl as Howl & { _sounds?: { _id: number; _node: GainNode }[] }
  )._sounds?.find((sound) => sound._id === id)?._node;
  if (!node || typeof node.connect !== "function") return;
  bedFilter ??= ctx.createBiquadFilter();
  bedFilter.type = "lowpass";
  bedFilter.frequency.value = 300 + 5100 * progress ** 1.35;
  bedFilter.disconnect();
  node.disconnect();
  node.connect(bedFilter);
  bedFilter.connect(Howler.masterGain);
}

let startingAmbient = false;
async function startAmbient() {
  if (music.length || startingAmbient || !audible()) return;
  startingAmbient = true;
  try {
    const assets = await readManifest();
    if (!audible() || useSiteStore.getState().introState !== "live") return;
    const sources = [assets?.sounds["hum-loop"], assets?.sounds["ambient-bed"]];
    if (!sources[0] || !sources[1]) return;
    music = sources.map((asset, i) => {
      const howl = track(asset!);
      const id = howl.play();
      howl.volume(0, id);
      if (i === 1) howl.once("play", () => patchBedFilter(howl, id), id);
      return { howl, id };
    });
    mix();
  } finally {
    startingAmbient = false;
  }
}

export function activateLiveAudio() {
  // The remaining sounds are requested on demand after the hero becomes live.
  void startAmbient();
}

export function bindAudioLifecycle() {
  const visibility = () => {
    Howler.mute(!audible());
    if (document.hidden) {
      if (voice) {
        voice.howl.stop(voice.id);
        voice = null;
        caption(null);
        mix();
      }
      for (const entry of music) entry.howl.pause(entry.id);
    } else {
      for (const entry of music) entry.howl.play(entry.id);
      if (useSiteStore.getState().introState === "live") activateLiveAudio();
    }
  };
  document.addEventListener("visibilitychange", visibility);
  Howler.mute(!audible());
  return () => document.removeEventListener("visibilitychange", visibility);
}

export function stopCue() {
  for (const sound of tracks.values()) sound.stop();
  bedFilter?.disconnect();
  music = [];
  voice = null;
  caption(null);
}

export const playCue = () => playSound("ui-click");
export const playChannelCue = () => playSound("channel-switch");
