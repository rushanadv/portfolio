/** Web Audio engine. Nothing is fetched until the browser lets it play. */

import { songs } from "@/content/songs";

/** Each song repeats its first two seconds, so both loop points avoid MP3 padding. */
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

let song = songs[0];
/** The face wears its earphones, and the music is heard through them. */
let worn = false;
let playing: { file: string; gain: GainNode; source: AudioBufferSourceNode };

/** Starts the chosen song and fades out the one before it. */
async function startMusic() {
  const { file, loop } = song;
  if (playing?.file === file) return;
  const buffer = await load(file);
  // They may have picked another while this one was loading.
  if (!buffer || !context || file !== song.file || playing?.file === file)
    return;
  const now = context.currentTime;
  if (playing) {
    const old = playing;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setTargetAtTime(0, now, 0.22);
    old.source.stop(now + 1.4);
    // A decoded song is large. The browser keeps the file itself.
    buffers.delete(old.file);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = LOOP_START;
  source.loopEnd = LOOP_START + loop;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.6, now + (playing ? 0.5 : 1.5));
  source.connect(gain).connect(tone);
  gain.connect(ear);
  source.start(0, LOOP_START);
  playing = { file, gain, source };
}

export const currentSong = () => song.id;
export const wearing = () => worn;

/** Puts the earphones in or takes them out. In them, the music is close and full. */
export function equip(next: boolean) {
  worn = next;
  try {
    localStorage.setItem("earphones", next ? "on" : "off");
  } catch {}
  setTone(cutoff);
  listeners.forEach((listener) => listener());
}

/** Plays this song, and turns the sound on if it was off. */
export function changeSong(id: string) {
  song = songs.find((entry) => entry.id === id) ?? songs[0];
  try {
    localStorage.setItem("song", song.id);
  } catch {}
  equip(true);
  if (!on || !awake) setSound(true);
  void startMusic();
}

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
  listeners.forEach((listener) => listener());
}

/**
 * Sound is on unless the visitor has turned it off. It starts as the page loads
 * where the browser allows that, and otherwise at their first press or key.
 */
export function armSound() {
  try {
    const last = songs.find(({ id }) => id === localStorage.getItem("song"));
    if (last) song = last;
    worn = localStorage.getItem("earphones") === "on";
    if (localStorage.getItem("sound") === "off") on = false;
    if (last || worn || !on) listeners.forEach((listener) => listener());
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

/** Listen once per frame. */
export function hearMusic(now: number) {
  const live = on && awake && context!.state === "running";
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
