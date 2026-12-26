/** Web Audio engine. Nothing is fetched until the browser lets it play. */

import {
  connectPlayer,
  expectPlayer,
  isGuest,
  playerState,
  playerTime,
  seekPlayer,
  wantPlayer,
  type Guest,
} from "./guest";

/** The song repeats its first two seconds, so both loop points avoid MP3 padding. */
const LOOP_START = 0.5;
/** Seconds before a machine loop repeats. */
const HUM_LENGTH = 4;

let context: AudioContext | undefined;
let master: GainNode;
let tone: BiquadFilterNode;
let bass: BiquadFilterNode;
let analyser: AnalyserNode;
let bins: Uint8Array<ArrayBuffer>;
let ear: AnalyserNode;
let spectrum: Uint8Array<ArrayBuffer>;
/** What the visitor wants. */
let on = true;
/** Whether the browser has let us start. */
let awake = false;
let level = 0;
let suspendTimer = 0;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const listeners = new Set<() => void>();

function load(name: string) {
  let buffer = buffers.get(name);
  if (!buffer) {
    buffer = fetch(`/sound/${name}.mp3`)
      .then((response) => {
        if (!response.ok) throw new Error(`${name}: ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => context!.decodeAudioData(data))
      .catch(() => {
        buffers.delete(name);
        return null;
      });
    buffers.set(name, buffer);
  }
  return buffer;
}

/** Late shift is the site's own song. The other is a visitor's, from Spotify. */
export type Song = "late" | "guest";
/** Seconds until Late shift repeats. The file runs two seconds longer. */
const LOOP_LENGTH = 102.88;
let song: Song = "late";
let guest: Guest | null = null;
/** The face wears its earphones, and the music is heard through them. */
let worn = false;
/** Whether the jack of the earphones is in the song. */
let plug = true;
/** Where Late shift was when the jack came out. */
let pausedAt = 0;
let playing:
  { gain: GainNode; source: AudioBufferSourceNode; began: number } | undefined;

const tell = () => listeners.forEach((listener) => listener());

async function startMusic(at = 0) {
  if (playing || song !== "late" || !plug) return;
  const buffer = await load("music");
  // They may have picked another while this one was loading.
  if (!buffer || !context || playing || song !== "late" || !plug) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = LOOP_START;
  source.loopEnd = LOOP_START + LOOP_LENGTH;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.6, now + (at ? 0.3 : 1.5));
  source.connect(gain).connect(tone);
  gain.connect(ear);
  source.start(0, LOOP_START + at);
  playing = { gain, source, began: now - at };
}

function stopMusic(fall = 0.22) {
  if (!playing || !context) return;
  const now = context.currentTime;
  playing.gain.gain.cancelScheduledValues(now);
  playing.gain.gain.setTargetAtTime(0, now, fall);
  playing.source.stop(now + fall * 6);
  playing = undefined;
}

/** How far the song is and how long it lasts, in seconds. */
export const songTime = () =>
  song === "guest"
    ? playerTime()
    : {
        at: playing ? (context!.currentTime - playing.began) % LOOP_LENGTH : 0,
        length: LOOP_LENGTH,
      };

/** Goes to this second of the song. */
export function seekSong(at: number) {
  if (song === "guest") return seekPlayer(at);
  if (!playing) return;
  stopMusic();
  void startMusic(Math.min(at, LOOP_LENGTH - 1));
}

export const currentSong = () => song;
/** The visitor's last song, whether it plays or not. */
export const guestSong = () => guest;
export const wearing = () => worn;
export const plugged = () => plug;

/** The jack comes out, and the song stops at once. */
export function unplug() {
  if (!plug) return;
  plug = false;
  pausedAt = song === "late" ? songTime().at : 0;
  stopMusic(0.012);
  wantPlayer(false);
  void play("jack-out", 0.7);
  tell();
}

/** The jack goes back into the song, which carries on from where it stopped. */
export function plugSong(click = true) {
  if (plug) return;
  plug = true;
  if (click) void play("jack-in", 0.6);
  if (song === "guest") wantPlayer(on);
  else if (awake) void startMusic(pausedAt);
  tell();
}

/** Puts the earphones in or takes them out. In them, the music is close and full. */
export function equip(next: boolean) {
  worn = next;
  // Without earphones there is no jack, and the song is in the room again.
  if (!next) plugSong(false);
  try {
    localStorage.setItem("earphones", next ? "on" : "off");
  } catch {}
  setTone(cutoff);
  tell();
}

function choose(next: Song) {
  song = next;
  plug = true;
  pausedAt = 0;
  if (next === "late") {
    wantPlayer(false);
    void startMusic();
  } else stopMusic();
}

/** Plays this song through the earphones, and turns the sound on if it was off. */
export function changeSong(next: Song) {
  choose(next);
  if (!on || !awake) setSound(true);
  else if (next === "guest") wantPlayer(true);
  equip(true);
}

function keepGuest(next: Guest) {
  guest = next;
  try {
    localStorage.setItem("guest", JSON.stringify(next));
  } catch {}
}

/** Plays a song the visitor brought, and keeps it for their next visit. */
export function bringSong(next: Guest) {
  if (next.path !== guest?.path) expectPlayer();
  keepGuest(next);
  changeSong("guest");
}

/** Their song has told its name. */
export function nameSong(named: Guest) {
  if (named.path !== guest?.path) return;
  keepGuest(named);
  tell();
}

/** The link led nowhere, so what was there before comes back. */
export function takeBack(before: Guest | null) {
  guest = before;
  try {
    if (before) localStorage.setItem("guest", JSON.stringify(before));
    else localStorage.removeItem("guest");
  } catch {}
  passTo("late");
}

/** Hushes the player while the visitor signs in on another tab. */
export const holdPlayer = () => wantPlayer(false);

/** Plays their song again in a player that has just been loaded anew. */
export function reopenPlayer() {
  expectPlayer();
  changeSong("guest");
}

/** Changes the song by itself: sound and earphones stay as they were. */
export function passTo(next: Song) {
  choose(next);
  if (next === "guest") wantPlayer(on);
  tell();
}

/** Follows the player, so that only one song is ever heard. */
export const followPlayer = (element: HTMLIFrameElement) =>
  connectPlayer(element, {
    change: tell,
    pressed: () => changeSong("guest"),
    over: () => passTo("late"),
  });

function create() {
  context = new AudioContext();
  master = context.createGain();
  master.gain.value = 0;
  tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 20000;
  tone.Q.value = 0.4;
  analyser = context.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;
  bins = new Uint8Array(analyser.frequencyBinCount);
  // The earphones bring the bass closer.
  bass = context.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 130;
  bass.gain.value = worn ? 4 : 0;
  tone.connect(bass).connect(master);
  master.connect(analyser);
  analyser.connect(context.destination);
  // Listens to the music alone, before the filter, so the face hears every beat.
  ear = context.createAnalyser();
  ear.fftSize = 1024;
  ear.smoothingTimeConstant = 0.3;
  ear.minDecibels = -90;
  ear.maxDecibels = -8;
  spectrum = new Uint8Array(ear.frequencyBinCount);
}

function fade(value: number, seconds: number) {
  const now = context!.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(value, now, seconds / 3);
}

/** Start the engine. Until the browser allows sound, this stays silent. */
function wake() {
  if (!on || awake) return;
  if (!context) create();
  awake = true;
  void context!.resume();
  fade(1, 0.6);
  void startMusic();
}

export function setSound(next: boolean) {
  try {
    localStorage.setItem("sound", next ? "on" : "off");
  } catch {}
  if (next && !awake) {
    on = true;
    wake();
  } else if (next !== on) {
    on = next;
    clearTimeout(suspendTimer);
    if (next) {
      void context!.resume();
      fade(1, 0.6);
    } else if (awake) {
      fade(0, 0.5);
      suspendTimer = window.setTimeout(() => void context!.suspend(), 900);
    }
  }
  if (song === "guest") wantPlayer(next && plug);
  tell();
}

/**
 * Sound is on unless the visitor has turned it off. It starts as the page loads
 * where the browser allows that, and otherwise at their first press or key.
 */
export function armSound() {
  try {
    // It waits in the station. Its site is only asked once it is picked.
    const last: unknown = JSON.parse(localStorage.getItem("guest") ?? "null");
    if (isGuest(last)) guest = last;
    worn = localStorage.getItem("earphones") === "on";
    if (localStorage.getItem("sound") === "off") on = false;
    if (guest || worn || !on) tell();
  } catch {}
  const attempt = () => {
    if (!on || awake || document.hidden) return;
    if (!context) create();
    // Settles only if sound is allowed, now or later.
    void context!.resume().then(() => {
      if (document.hidden) void context!.suspend();
      else wake();
    });
  };
  attempt();
  // A page opened in a background tab waits until it is looked at.
  document.addEventListener("visibilitychange", attempt);
  const events = [
    "pointerdown",
    "pointerup",
    "touchend",
    "keydown",
    "click",
  ] as const;
  const start = (event: Event) => {
    if (awake) return disarm();
    // These buttons decide about sound themselves.
    if ((event.target as Element).closest?.("[data-sound]")) return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    wake();
  };
  const disarm = () => {
    document.removeEventListener("visibilitychange", attempt);
    events.forEach((name) => window.removeEventListener(name, start));
  };
  events.forEach((name) => window.addEventListener(name, start));
  return disarm;
}

export const soundOn = () => on;

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function play(name: string, volume = 0.5) {
  if (!on || !awake || document.hidden) return;
  const asked = context!.currentTime;
  const buffer = await load(name);
  // Skip a cue that arrives too late to match what is on screen.
  if (!buffer || !on || context!.currentTime - asked > 0.8) return;
  const source = context!.createBufferSource();
  const gain = context!.createGain();
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start();
}

interface Hum {
  gain: GainNode;
  source: AudioBufferSourceNode;
  volume: number;
  rate: number;
}
const hums = new Map<string, Hum | "loading">();

/**
 * Hold a machine loop at this volume and speed. Call every frame; volume 0 ends it.
 * Two machines can share a file: "saw:rival" plays saw.mp3 a second time.
 */
export function hum(name: string, volume: number, rate = 1) {
  if (!context || !awake) return;
  const current = hums.get(name);
  if (volume < 0.005) {
    if (current && current !== "loading") {
      current.gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
      current.source.stop(context.currentTime + 1);
    }
    hums.delete(name);
    return;
  }
  if (!on || current === "loading") return;
  if (!current) {
    hums.set(name, "loading");
    void load(name.split(":")[0]).then((buffer) => {
      if (hums.get(name) !== "loading") return;
      if (!buffer) return void hums.delete(name);
      const source = context!.createBufferSource();
      const gain = context!.createGain();
      source.buffer = buffer;
      source.loop = true;
      // Each file repeats its start at its end, so both points avoid MP3 padding.
      source.loopStart = 0.2;
      source.loopEnd = 0.2 + HUM_LENGTH;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.start(0, 0.2);
      hums.set(name, { gain, source, volume: 0, rate: 1 });
    });
    return;
  }
  if (Math.abs(volume - current.volume) > 0.01) {
    current.volume = volume;
    current.gain.gain.setTargetAtTime(volume, context.currentTime, 0.12);
  }
  if (Math.abs(rate - current.rate) > 0.01) {
    current.rate = rate;
    current.source.playbackRate.setTargetAtTime(
      rate,
      context.currentTime,
      0.08,
    );
  }
}

export function preload(names: string[]) {
  if (context) names.forEach((name) => void load(name));
}

/** The current scene's own sound of the music. */
let cutoff = 20000;

export function setTone(frequency: number) {
  cutoff = frequency;
  if (!context) return;
  const { currentTime } = context;
  // Earphones keep the room out, but a held object still pulls the music under.
  const heard = worn && frequency > 420 ? 20000 : frequency;
  tone.frequency.setTargetAtTime(heard, currentTime, 0.6);
  bass.gain.setTargetAtTime(worn ? 4 : 0, currentTime, 0.3);
}

/** Current loudness of the low end, 0 to 1. Read once per frame. */
export function readLevel() {
  let target = 0;
  if (on && awake) {
    analyser.getByteFrequencyData(bins);
    for (let i = 1; i < 14; i++) target += bins[i];
    target /= 13 * 255;
  }
  if (guestPlays()) target = Math.max(target, 0.2 + music.bass * 0.3);
  level += (target - level) * 0.18;
  return level;
}

/** The music as the face hears it. Every value is 0 to 1; `beats` counts the drum hits. */
export const music = { bass: 0, mid: 0, high: 0, beats: 0, playing: false };
const peaks = { bass: 0.001, mid: 0.001, high: 0.001, hit: 0.001 };
/** The analyser answers in decibels; loudness is easier to compare. */
const loudness = Float32Array.from({ length: 256 }, (_, value) =>
  value ? Math.pow(10, ((value / 255) * 82 - 82) / 20) : 0,
);
const heardBefore = new Float32Array(512);
let lastBeat = 0;

const guestPlays = () =>
  on && song === "guest" && plug && playerState().playing;
/** Seconds between the beats of a song that cannot be heard. */
const PULSE = 0.68;
let lastPulse = 0;

/**
 * A browser never lets a page listen to another site's player. While it plays, the
 * face keeps a calm time of its own, and it stops when the song does.
 */
function imagineMusic(now: number) {
  const live = guestPlays();
  music.playing = live;
  const beat = Math.floor(now / PULSE);
  const since = (now / PULSE) % 1;
  const accent = beat % 2 ? 0.7 : 1;
  const to = (name: "bass" | "mid" | "high", value: number) => {
    music[name] += ((live ? value : 0) - music[name]) * (live ? 0.35 : 0.1);
  };
  to("bass", accent * Math.exp(-since * 3.2));
  to("mid", 0.45 + 0.25 * Math.sin(now * 1.7) + 0.15 * Math.sin(now * 4.1));
  to("high", 0.75 * Math.exp(-((since + 0.5) % 1) * 5));
  if (live && beat !== lastPulse) {
    lastPulse = beat;
    music.beats++;
  }
  return music;
}

/** How loud one part of the song is, from its lowest notes (0) to its highest (1). */
export function loud(part: number) {
  if (song === "guest") {
    const wave = 0.5 + 0.5 * Math.sin(part * 17 + lastPulse * 1.9);
    return (
      music.bass * (1 - part) + music.mid * wave * 0.7 + music.high * part * 0.4
    );
  }
  const from = 1.5 * 110 ** part;
  const bin = Math.min(spectrum.length - 2, Math.floor(from));
  const between = from - bin;
  return Math.sqrt(
    loudness[spectrum[bin]] * (1 - between) +
      loudness[spectrum[bin + 1]] * between,
  );
}

/** Listen once per frame. */
export function hearMusic(now: number) {
  if (song === "guest") return imagineMusic(now);
  const live = on && awake && plug && context!.state === "running";
  music.playing = live;
  if (live) ear.getByteFrequencyData(spectrum);
  // Measure against the loudest recent moment, so quiet passages still move.
  const against = (name: keyof typeof peaks, value: number) => {
    peaks[name] = Math.max(0.001, value, peaks[name] * 0.997);
    return value / peaks[name];
  };
  const band = (name: "bass" | "mid" | "high", from: number, to: number) => {
    let sum = 0;
    if (live) for (let i = from; i < to; i++) sum += loudness[spectrum[i]];
    const value = live ? against(name, sum / (to - from)) : 0;
    music[name] += (value - music[name]) * (value > music[name] ? 0.6 : 0.1);
  };
  band("bass", 1, 5);
  band("mid", 8, 40);
  band("high", 90, 220);
  // A drum hit is a sudden rise, wherever in the spectrum it is. Never more
  // than about two rings a second, so the light does not flash.
  if (!live) return music;
  let rise = 0;
  for (let i = 1; i < 220; i++) {
    const value = Math.sqrt(loudness[spectrum[i]]);
    rise += Math.max(0, value - heardBefore[i]);
    heardBefore[i] = value;
  }
  if (against("hit", rise) > 0.4 && now - lastBeat > 0.42) {
    lastBeat = now;
    music.beats++;
  }
  return music;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!on || !awake || !context) return;
    void (document.hidden ? context.suspend() : context.resume());
  });
}
