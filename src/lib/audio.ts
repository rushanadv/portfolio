import { Howl, Howler } from "howler";
import { useSiteStore } from "@/store/useSiteStore";
import {
  soundtrackId,
  legacySoundtrackId,
  type AudioAsset,
  type AudioManifest,
} from "./audioManifest";

type Caption = { text: string; duration: number } | null;
const captionListeners = new Set<(caption: Caption) => void>();
const tracks = new Map<string, Howl>();
const uiCues = new Set([
  "ui-hover",
  "ui-click",
  "section-blip",
  "terminal-key",
  "lens-tick",
  "terminal-enter",
  "terminal-error",
  "achievement-ding",
]);
const terminalKeyRates = [0.94, 1, 1.06] as const;
let manifest: AudioManifest | null = null;
let loading: Promise<AudioManifest | null> | undefined;
let unlocked = false;
let bootAudioUnlocked = false;
let departure: { howl: Howl; id: number; duration: number } | undefined;
let music: { howl: Howl; id: number }[] = [];
let voice: { howl: Howl; id: number } | null = null;
let captionTimeout: number | undefined;
let scrollEnergy = 0;
let previousScroll = 0;
let contour = 0;
let bootFinished = false;
let crashed = false;
let riser: { howl: Howl; id: number } | undefined;
let hideTimer = 0;
type DestructMix = "normal" | "duck" | "silence" | "blast" | "muffled";
let destructMix: DestructMix = "normal";
const soundtrackVolume = () =>
  destructMix === "normal"
    ? voice || crashed
      ? 0.08
      : 0.22
    : destructMix === "duck"
      ? 0.035
      : 0;

export function setDestructMix(mode: DestructMix) {
  destructMix = mode;
  Howler.mute(!audible());
  const hum = music[0];
  if (hum)
    hum.howl.fade(
      readVolume(hum.howl, hum.id),
      mode === "normal" ? 0.035 : 0,
      140,
      hum.id,
    );
  mix();
}

export function preloadDestructCues(ids: string[]) {
  if (!audible()) return;
  void readManifest().then((assets) => {
    for (const id of ids) {
      const asset = assets?.sounds[id];
      if (asset) track(asset);
    }
  });
}

export function startDestructHum() {
  if (!audible()) return () => {};
  let stop: (() => void) | undefined;
  let cancelled = false;
  void readManifest().then((assets) => {
    const asset = assets?.sounds["dnp-hum"];
    if (!asset || cancelled || !audible()) return;
    const howl = track(asset);
    const id = howl.play();
    howl.loop(true, id);
    howl.fade(0, asset.volume, 320, id);
    stop = () => {
      howl.fade(readVolume(howl, id), 0, 160, id);
      window.setTimeout(() => howl.stop(id), 175);
    };
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}

export function stopDestructCues(ids: string[]) {
  for (const id of ids) {
    const asset = manifest?.sounds[id];
    const howl = asset && tracks.get(asset.files[0]);
    if (!howl) continue;
    if (voice?.howl === howl) {
      voice = null;
      caption(null);
    }
    howl.stop();
  }
}

function updateFilter() {
  if (!bedFilter || !Howler.ctx) return;
  const base = /^\/work\/?$/.test(location.pathname) ? 4200 : 2500;
  const cutoff =
    contour > 0.12 && contour < 0.99
      ? 1500 + (10500 * (contour - 0.12)) / 0.87
      : base + (12000 - base) * scrollEnergy;
  bedFilter.frequency.setTargetAtTime(
    destructMix === "muffled" ? 350 : cutoff,
    Howler.ctx.currentTime,
    0.2,
  );
}

export function updateContourAudio(progress: number) {
  const previous = contour;
  contour = progress;
  updateFilter();
  if (previous < 0.12 && progress >= 0.12 && progress < 0.45 && audible()) {
    const asset =
      manifest?.sounds["tr-dive"] ?? manifest?.sounds["contour-riser"];
    if (asset) {
      const howl = track(asset);
      const id = howl.play();
      riser = { howl, id };
      howl.once(
        "end",
        () => {
          if (riser?.id === id) riser = undefined;
        },
        id,
      );
    }
  }
  if (riser) {
    const { howl, id } = riser;
    if (progress < previous || progress < 0.12 || progress >= 0.45) {
      howl.fade(readVolume(howl, id), 0, 260, id);
      howl.once("fade", () => howl.stop(id), id);
      riser = undefined;
    } else {
      const advance = Math.max(0, Math.min(1, (progress - 0.12) / 0.33));
      howl.rate(0.85 + advance * 0.3, id);
      howl.volume(0.12 + advance * 0.18, id);
    }
  }
}

export function setCrashAudio(active: boolean) {
  crashed = active;
  mix();
}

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

const crashSounds = [
  "crt-off",
  "crash-alarm",
  "glitch-burst",
  "voice-crash",
  "crash-tapestop",
  "crash-error-ding",
  "crash-meltdown",
  "crash-bsod",
];

export function rampCrashAudio() {
  if (!audible()) return;
  const playing = [...tracks.values()]
    .filter((howl) => howl.playing())
    .map((howl) => ({ howl, rate: howl.rate() }));
  const started = performance.now();
  const slow = () => {
    const p = Math.min(1, (performance.now() - started) / 230);
    for (const { howl, rate } of playing)
      howl.rate(p < 1 ? rate * (1 - p * 0.65) : rate);
    if (p < 1) window.requestAnimationFrame(slow);
  };
  slow();
}

export function playCrashDing(index: number) {
  const asset = manifest?.sounds["crash-error-ding"];
  if (!asset || !audible()) return;
  const howl = track(asset);
  for (const id of crashDings) if (!howl.playing(id)) crashDings.delete(id);
  if (crashDings.size >= 6) return;
  const id = howl.play();
  crashDings.add(id);
  howl.rate(1 + index * 0.03, id);
  howl.volume(asset.volume, id);
}
const crashDings = new Set<number>();

const introCues = [
  "ig-sub-drop",
  "ig-heartbeat",
  "ig-hyperspace",
  "ig-impact",
  "vo-detected",
  "vo-decrypt",
  "vo-hey",
];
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
  const optional = introCues.map((id) => assets.sounds[id]).filter(Boolean);
  const loaded = await Promise.all(
    [...new Set([...sounds.filter(Boolean), ...optional].map(track))].map(
      preload,
    ),
  );
  return sounds.every(Boolean) && loaded.every(Boolean);
}

function audible() {
  return (
    destructMix !== "silence" &&
    unlocked &&
    useSiteStore.getState().soundOn &&
    !document.hidden
  );
}

// Visibility already reports hidden when the departure cue is requested.
// The audio lifecycle fades the bed and mutes the bus shortly afterward.
let scrollWhoosh: { howl: Howl; id: number } | undefined;

export function setScrollWhoosh(intensity: number) {
  if (!audible() || intensity <= 0.015) {
    if (scrollWhoosh) scrollWhoosh.howl.stop(scrollWhoosh.id);
    scrollWhoosh = undefined;
    return;
  }
  const asset = manifest?.sounds["scroll-whoosh"];
  if (!asset) return;
  if (!scrollWhoosh) {
    const howl = track(asset);
    if (howl.state() !== "loaded") return;
    const id = howl.play();
    howl.loop(true, id);
    scrollWhoosh = { howl, id };
  }
  scrollWhoosh.howl.volume(
    Math.min(asset.volume, 0.14) * intensity,
    scrollWhoosh.id,
  );
}

export function playTabLeave() {
  if (
    !bootAudioUnlocked ||
    !useSiteStore.getState().soundOn ||
    destructMix !== "normal"
  )
    return;
  const asset = manifest?.sounds["tab-leave"];
  if (!asset) return;
  const howl = track(asset);
  const id = howl.play();
  howl.volume(asset.volume, id);
  departure = { howl, id, duration: asset.duration };
  if (document.hidden) scheduleHiddenMute();
}

const tabReturnCues = [
  "tab-leave",
  "tab-return",
  "vo-where-1",
  "vo-where-2",
  "vo-where-3",
  "vo-told-you",
];

function warmTabReturnAudio() {
  if (!bootAudioUnlocked || !audible()) return;
  const warm = () => {
    if (!audible()) return;
    void readManifest().then((assets) => {
      if (!audible()) return;
      for (const id of tabReturnCues) {
        const asset = assets?.sounds[id];
        if (asset) track(asset); // Howler decodes Web Audio buffers during preload.
      }
    });
  };
  if (typeof window.requestIdleCallback === "function")
    window.requestIdleCallback(warm, { timeout: 500 });
  else window.setTimeout(warm, 0);
}

export function playTabReturn(id: string) {
  const asset = manifest?.sounds[id];
  if (
    bootAudioUnlocked &&
    asset &&
    tracks.get(asset.files[0])?.state() === "loaded"
  )
    playSound(id);
}

export function setSoundPreference(enabled: boolean) {
  useSiteStore.getState().setSound(enabled);
  try {
    localStorage.setItem("signal-sound", enabled ? "on" : "off");
  } catch {}
  if (enabled) {
    unlocked = true;
    void Howler.ctx?.resume().catch(() => {});
    warmTabReturnAudio();
  }
  Howler.mute(!audible());
  if (!enabled) stopCue();
  if (
    enabled &&
    (bootFinished ||
      location.pathname === "/work" ||
      useSiteStore.getState().introState === "live")
  )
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

const bootCueIds = [
  "boot-sub-boom",
  "boot-drone",
  "boot-kick",
  "boot-riser",
  "boot-drop",
  "boot-standby",
];
type BootCue = { howl: Howl; id: number; filter?: BiquadFilterNode };
let bootMix: ReturnType<typeof createBootMix> | undefined;

function createBootMix() {
  let progress = 0;
  let ready = false;
  let previousProgress = 0;
  let previousTime = 0;
  let millisecondsPerUnit = 0;
  let began = false;
  let stopped = false;
  let dropped = false;
  let riserAttempted = false;
  let drone: BootCue | undefined;
  let riser: BootCue | undefined;
  const playing: BootCue[] = [];

  function cue(key: string, level?: number): BootCue | undefined {
    const asset = manifest?.sounds[key];
    if (!asset || !audible()) return;
    const howl = track(asset);
    const entry = { howl, id: howl.play() };
    howl.volume(level ?? asset.volume, entry.id);
    playing.push(entry);
    return entry;
  }

  function update() {
    if (!began || !audible()) return;
    if (ready) {
      if (dropped) return;
      dropped = true;
      if (drone) {
        drone.howl.fade(readVolume(drone.howl, drone.id), 0, 140, drone.id);
        drone.howl.once("fade", () => drone?.howl.stop(drone.id), drone.id);
      }
      if (riser) riser.howl.stop(riser.id);
      cue("boot-drop");
      cue("boot-standby");
      return;
    }
    if (!drone) {
      drone = cue("boot-drone", 0);
      const current = drone;
      current?.howl.once(
        "play",
        () => {
          if (!began || !Howler.ctx || !Howler.usingWebAudio) return;
          const node = (
            current.howl as Howl & {
              _sounds?: { _id: number; _node: GainNode }[];
            }
          )._sounds?.find((entry) => entry._id === current.id)?._node;
          if (!node || typeof node.connect !== "function") return;
          const filter = Howler.ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = 300 + 3700 * progress;
          node.disconnect();
          node.connect(filter);
          filter.connect(Howler.masterGain);
          current.filter = filter;
        },
        current.id,
      );
    }
    if (drone) {
      drone.howl.fade(
        readVolume(drone.howl, drone.id),
        0.035 + progress * 0.12,
        350,
        drone.id,
      );
      if (drone.filter && Howler.ctx) {
        drone.filter.frequency.setTargetAtTime(
          300 + 3700 * progress,
          Howler.ctx.currentTime,
          0.16,
        );
      }
    }
    const riserAsset = manifest?.sounds["boot-riser"];
    if (!riserAttempted && progress >= 0.7 && progress < 1 && riserAsset) {
      riserAttempted = true;
      riser = cue("boot-riser");
      if (riser) {
        const remaining = (millisecondsPerUnit * (1 - progress)) / 1000 || 1;
        riser.howl.rate(
          Math.min(2, Math.max(0.65, riserAsset.duration / remaining)),
          riser.id,
        );
      }
    }
  }

  return {
    arm() {
      if (stopped || began || useSiteStore.getState().introState !== "boot")
        return;
      let preference: string | null = null;
      try {
        preference = localStorage.getItem("signal-sound");
      } catch {}
      if (
        preference === "off" ||
        (preference === null &&
          matchMedia("(prefers-reduced-motion: reduce)").matches)
      )
        return;
      began = true;
      // Unlock in the gesture handler, including when the manifest is still loading.
      unlocked = true;
      bootAudioUnlocked = true;
      useSiteStore.getState().setSound(true);
      void Howler.ctx?.resume().catch(() => {});
      Howler.mute(!audible());
      warmTabReturnAudio();
      void readManifest().then(() => {
        if (!began || !audible()) return;
        cue("boot-sub-boom");
        update();
      });
    },
    progress(value: number, isReady: boolean) {
      const now = performance.now();
      if (value > previousProgress) {
        if (previousTime)
          millisecondsPerUnit =
            (now - previousTime) / (value - previousProgress);
        previousProgress = value;
        previousTime = now;
      }
      if (progress === value && ready === isReady) return;
      progress = value;
      ready = isReady;
      update();
    },
    kick() {
      if (began && !dropped) cue("boot-kick");
    },
    stop() {
      stopped = true;
      began = false;
      for (const entry of playing) {
        entry.howl.stop(entry.id);
        entry.filter?.disconnect();
      }
      playing.length = 0;
    },
  };
}

export function startBootSoundscape() {
  const mix = createBootMix();
  bootMix = mix;
  void readManifest().then((assets) => {
    if (bootMix !== mix) return;
    for (const key of bootCueIds) {
      const asset = assets?.sounds[key];
      if (asset) track(asset);
    }
  });
  window.addEventListener("pointerdown", mix.arm);
  window.addEventListener("keydown", mix.arm);
  return () => {
    window.removeEventListener("pointerdown", mix.arm);
    window.removeEventListener("keydown", mix.arm);
    mix.stop();
    if (bootMix === mix) bootMix = undefined;
  };
}

export function setBootProgress(progress: number, ready = progress >= 1) {
  bootMix?.progress(Math.max(0, Math.min(1, progress)), ready);
}

export function enableBootSound() {
  bootMix?.stop();
  let preference: string | null = null;
  try {
    preference = localStorage.getItem("signal-sound");
  } catch {}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!(preference === "on" || (preference === null && !reduced))) return;
  bootAudioUnlocked = true;
  setSoundPreference(true);
  playSound("crt-on");
  playVoice("voice-boot");
}

export function playSound(id: string, fallback?: string, rate?: number) {
  if (!audible()) return;
  if (id === "boot-ok") bootMix?.kick();
  const isEarly =
    bootSounds.includes(id) ||
    location.pathname === "/work" ||
    /^(ig-|vo-)/.test(id);
  if (
    !isEarly &&
    useSiteStore.getState().introState !== "live" &&
    !crashSounds.includes(id)
  )
    return;
  const now = performance.now();
  if (
    now - (effectTimes.get(id) ?? -Infinity) <
    (id === "stack-thud"
      ? 90
      : id === "ui-hover"
        ? 80
        : id === "lens-tick"
          ? 300
          : 42)
  )
    return;
  effectTimes.set(id, now);
  function play(assets: AudioManifest | null) {
    if (!audible()) return;
    const resolvedId = assets?.sounds[id]
      ? id
      : (fallback ?? (id === "archive-open" ? "channel-switch" : id));
    const asset = assets?.sounds[resolvedId];
    if (!asset) return;
    const howl = track(asset);
    const random =
      resolvedId === "key-tick" ||
      resolvedId === "stack-thud" ||
      resolvedId.startsWith("ig-") ||
      resolvedId.startsWith("tr-");
    const index = random
      ? Math.floor(Math.random() * (asset.sprite?.length ?? 1))
      : 0;
    const sound = asset.sprite
      ? howl.play(`${resolvedId}-${index}`)
      : howl.play();
    howl.volume(
      uiCues.has(resolvedId)
        ? Math.min(asset.volume, voice ? 0.07 : 0.14)
        : asset.volume,
      sound,
    );
    if (resolvedId === "terminal-key")
      howl.rate(
        terminalKeyRates[Math.floor(Math.random() * terminalKeyRates.length)],
        sound,
      );
    else if (random || rate)
      howl.rate(
        (rate ?? 1) * (random ? 0.94 + Math.random() * 0.12 : 1),
        sound,
      );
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
  const bed = music[1];
  if (!bed || document.hidden) return;
  bed.howl.fade(
    readVolume(bed.howl, bed.id),
    soundtrackVolume(),
    voice || crashed ? 180 : 1500,
    bed.id,
  );
  updateFilter();
}

// Howler accepts the sound ID as its single argument when reading instance volume.
const readVolume = (howl: Howl, id: number) =>
  (howl.volume as unknown as (id: number) => number).call(howl, id);

export function setAudioProgress(value: number) {
  const next = Math.min(1, Math.abs(value - previousScroll) * 130);
  previousScroll = value;
  scrollEnergy = scrollEnergy * 0.7 + next * 0.3;
  updateFilter();
}

export function setAudioMotion(velocity: number) {
  scrollEnergy = Math.max(Math.abs(velocity), scrollEnergy * 0.91);
  updateFilter();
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
  bedFilter.frequency.value = 2500;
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
    if (!audible()) return;
    const sources = [
      assets?.sounds["hum-loop"],
      assets?.sounds[soundtrackId] ?? assets?.sounds[legacySoundtrackId],
    ];
    if (!sources[0] || !sources[1]) return;
    music = sources.map((asset, i) => {
      const howl = track(asset!);
      const id = howl.play();
      howl.volume(0, id);
      if (i === 1) howl.once("play", () => patchBedFilter(howl, id), id);
      howl.fade(
        0,
        i === 0 ? (destructMix === "normal" ? 0.035 : 0) : soundtrackVolume(),
        4000,
        id,
      );
      return { howl, id };
    });
    updateFilter();
  } finally {
    startingAmbient = false;
  }
}

export function activateLiveAudio() {
  if (useSiteStore.getState().introState === "live") bootMix?.stop();
  bootFinished = true;
  warmTabReturnAudio();
  // The remaining sounds are requested on demand after the hero becomes live.
  void startAmbient();
}

function scheduleHiddenMute() {
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(
    () => {
      for (const entry of music) entry.howl.pause(entry.id);
      Howler.mute(true);
    },
    Math.max(200, (departure?.duration ?? 0) * 1000),
  );
}

export function bindAudioLifecycle() {
  const visibility = () => {
    clearTimeout(hideTimer);
    if (document.hidden) {
      if (voice) {
        voice.howl.stop(voice.id);
        voice = null;
        caption(null);
      }
      for (const entry of music)
        entry.howl.fade(readVolume(entry.howl, entry.id), 0, 180, entry.id);
      scheduleHiddenMute();
    } else {
      if (departure) {
        departure.howl.stop(departure.id);
        departure = undefined;
      }
      Howler.mute(!audible());
      if (!audible()) return;
      for (const [i, entry] of music.entries()) {
        if (!entry.howl.playing(entry.id)) entry.howl.play(entry.id);
        entry.howl.fade(
          readVolume(entry.howl, entry.id),
          i === 0 ? (destructMix === "normal" ? 0.035 : 0) : soundtrackVolume(),
          1500,
          entry.id,
        );
      }
      if (bootFinished || location.pathname === "/work") void startAmbient();
    }
  };
  const unsubscribe = useSiteStore.subscribe((state, previous) => {
    if (
      state.introState === "live" &&
      state.activeSection !== previous.activeSection &&
      !document.documentElement.hasAttribute("data-destruct-eye")
    )
      playSound("section-blip");
  });
  document.addEventListener("visibilitychange", visibility);
  Howler.mute(!audible());
  return () => {
    clearTimeout(hideTimer);
    if (departure) departure.howl.stop(departure.id);
    departure = undefined;
    unsubscribe();
    document.removeEventListener("visibilitychange", visibility);
  };
}

export function stopCue() {
  for (const sound of tracks.values()) sound.stop();
  bedFilter?.disconnect();
  music = [];
  riser = undefined;
  voice = null;
  caption(null);
}

export const playCue = () => playSound("ui-click");
export const playChannelCue = () => playSound("channel-switch");

export function playVoiceOnce(id: string, fallback?: string) {
  if (!audible()) return;
  const queue = (assets: AudioManifest | null) => {
    if (
      !audible() ||
      !(assets?.sounds[id] || (fallback && assets?.sounds[fallback]))
    )
      return;
    try {
      if (sessionStorage.getItem(`signal:voice:${id}`)) return;
      sessionStorage.setItem(`signal:voice:${id}`, "1");
    } catch {}
    playSound(id, fallback);
  };
  if (manifest) queue(manifest);
  else void readManifest().then(queue);
}

export function setIgnitionAudio(silent: boolean) {
  Howler.mute(silent || !audible());
}

export function endIgnitionAudio() {
  for (const [name, howl] of tracks) {
    if (
      name.includes("/ig-") ||
      name.includes("/vo-detected.") ||
      name.includes("/vo-decrypt.")
    )
      howl.stop();
  }
  setIgnitionAudio(false);
}
