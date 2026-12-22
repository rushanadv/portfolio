/** Web Audio engine. Nothing is fetched until the visitor turns sound on. */

const LOOP_START = 0.5;
const LOOP_LENGTH = 102.88;
/** Seconds before a machine loop repeats. */
const HUM_LENGTH = 4;

let context: AudioContext | undefined;
let master: GainNode;
let tone: BiquadFilterNode;
let analyser: AnalyserNode;
let bins: Uint8Array<ArrayBuffer>;
let on = false;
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

async function startMusic() {
  const buffer = await load("music");
  if (!buffer || !context) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  // The file repeats its first two seconds, so both loop points avoid MP3 padding.
  source.loopStart = LOOP_START;
  source.loopEnd = LOOP_START + LOOP_LENGTH;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, context.currentTime);
  gain.gain.linearRampToValueAtTime(0.6, context.currentTime + 5);
  source.connect(gain).connect(tone);
  source.start(0, LOOP_START);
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
  tone.connect(master);
  master.connect(analyser);
  analyser.connect(context.destination);
  void startMusic();
}

function fade(value: number, seconds: number) {
  const now = context!.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(value, now, seconds / 3);
}

export function setSound(next: boolean) {
  if (next === on) return;
  if (next && !context) create();
  on = next;
  clearTimeout(suspendTimer);
  if (next) {
    void context!.resume();
    fade(1, 0.6);
  } else {
    fade(0, 0.5);
    suspendTimer = window.setTimeout(() => void context!.suspend(), 900);
  }
  listeners.forEach((listener) => listener());
}

export const soundOn = () => on;

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function play(name: string, volume = 0.5) {
  if (!on || document.hidden) return;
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

let humming: {
  name: string;
  gain: GainNode;
  source: AudioBufferSourceNode;
} | null = null;
let humVolume = 0;
let humAsked = "";

/** Keep one machine loop running at this volume. Called every frame. */
export function hum(name: string | null, volume: number) {
  if (!context) return;
  if (humming && humming.name !== name) {
    const { gain, source } = humming;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
    source.stop(context.currentTime + 1);
    humming = null;
  }
  humAsked = name ?? "";
  if (!name || !on) return;
  if (!humming) {
    void load(name).then((buffer) => {
      if (!buffer || !context || humming || humAsked !== name) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      // Each file repeats its start at its end, so both points avoid MP3 padding.
      source.loopStart = 0.2;
      source.loopEnd = 0.2 + HUM_LENGTH;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.start(0, 0.2);
      humming = { name, gain, source };
      humVolume = 0;
    });
    return;
  }
  if (Math.abs(volume - humVolume) > 0.01) {
    humVolume = volume;
    humming.gain.gain.setTargetAtTime(volume, context.currentTime, 0.12);
  }
}

export function preload(names: string[]) {
  if (context) names.forEach((name) => void load(name));
}

export function setTone(frequency: number) {
  if (context)
    tone.frequency.setTargetAtTime(frequency, context.currentTime, 0.6);
}

/** Current loudness of the low end, 0 to 1. Read once per frame. */
export function readLevel() {
  let target = 0;
  if (on && context) {
    analyser.getByteFrequencyData(bins);
    for (let i = 1; i < 14; i++) target += bins[i];
    target /= 13 * 255;
  }
  level += (target - level) * 0.18;
  return level;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!on || !context) return;
    void (document.hidden ? context.suspend() : context.resume());
  });
}
