import { scenes, sceneIndex } from "@/content/scenes";
import { play, setTone, soundOn } from "./sound";

/**
 * One number drives the whole site: `t`, the position in the scene list.
 * Scroll sets it on the home page; other pages pin it to a single scene.
 */
export const stage = {
  from: 0,
  to: 0,
  mix: 0,
  /** 0 is loose text, 1 is a formed shape. */
  form: 0.2,
  formTarget: 0.86,
  /** Fades the characters behind reading sections. */
  fade: 1,
  velocity: 0,
  /** Power of the robot in the way into the game. */
  throttle: 1,
  /** How much of the introduction has been read, from 0 to 1. */
  read: 0,
  /** Letters the visitor has written that reach the face this frame. */
  strikes: [] as { letter: string; x: number; y: number }[],
  entered: false,
};

let t = 0;
let target = 0;
let jump: { from: number; to: number; at: number } | null = null;
let pinned: number | null = null;
let marks: { index: number; edge: number }[] = [];
let articles: { index: number; element: HTMLElement; last: number }[] = [];
let reading: { top: number; bottom: number; strength: number }[] = [];
let flow: { top: number; bottom: number }[] = [];
let runs: { element: HTMLElement; top: number; length: number }[] = [];
let away = false;
let over = false;
let lastY = 0;
let settled = -1;
let moving = false;
let quietUntil = 0;
const enterListeners = new Set<() => void>();

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a: number, b: number, n: number) => {
  const x = clamp((n - a) / (b - a));
  return x * x * (3 - 2 * x);
};

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const grounds = scenes.map((scene) => channels(scene.ground));
const inks = scenes.map((scene) => channels(scene.ink));
const blend = (a: number[], b: number[], n: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * n)).join(" ")})`;

export function enter() {
  if (stage.entered) return;
  stage.entered = true;
  stage.formTarget = 1;
  void play("bloom", 0.8);
  enterListeners.forEach((listener) => listener());
}

export function subscribeEnter(listener: () => void) {
  enterListeners.add(listener);
  return () => void enterListeners.delete(listener);
}

/** Read the page once per layout change, never during a frame. */
export function measureStage() {
  const y = window.scrollY;
  const height = window.innerHeight;
  const box = (element: Element) => element.getBoundingClientRect();
  marks = [...document.querySelectorAll<HTMLElement>("[data-scene]")].map(
    (element) => ({
      index: sceneIndex(element.dataset.scene!),
      edge: box(element).top + y - height * 0.5,
    }),
  );
  articles = [...document.querySelectorAll<HTMLElement>("[data-act]")].map(
    (element) => ({
      index: sceneIndex(element.dataset.act!),
      element,
      last: NaN,
    }),
  );
  runs = [...document.querySelectorAll<HTMLElement>("[data-progress]")].map(
    (element) => ({
      element,
      top: box(element).top + y,
      length: Math.max(1, box(element).height - height),
    }),
  );
  // "tall" areas count only on phones.
  const tall = window.innerWidth / height < 0.9;
  flow = [...document.querySelectorAll<HTMLElement>("[data-flow]")]
    .filter((element) => tall || element.dataset.flow !== "tall")
    .map((element) => ({
      top: box(element).top + y,
      bottom: box(element).bottom + y,
    }));
  reading = [...document.querySelectorAll<HTMLElement>("[data-reading]")]
    .filter((element) => tall || element.dataset.reading !== "tall")
    .map((element) => ({
      top: box(element).top + y,
      bottom: box(element).bottom + y,
      strength: element.dataset.reading === "tall" ? 0.8 : 1,
    }));
}

export function pinScene(id: string | null, instant = false) {
  pinned = id === null ? null : sceneIndex(id);
  if (pinned !== null && !stage.entered) {
    stage.entered = true;
    stage.formTarget = 1;
  }
  if (pinned === null || pinned === Math.round(t)) return;
  if (instant) {
    t = target = pinned;
    jump = null;
    settled = pinned;
  } else {
    jump = { from: Math.round(t), to: pinned, at: performance.now() };
  }
}

export function loosen(loose: boolean) {
  stage.formTarget = loose ? 0.12 : 1;
}

/** Called by the frame loop. Returns nothing: every reader looks at `stage`. */
export function updateStage(delta: number, now: number) {
  const y = window.scrollY;
  const height = window.innerHeight;
  if (pinned === null) {
    if (y > 40) enter();
    const reach = height * 0.25;
    let position = marks.length ? marks[0].index : 0;
    for (let i = 1; i < marks.length; i++)
      position +=
        (marks[i].index - marks[i - 1].index) *
        smooth(marks[i].edge - reach, marks[i].edge + reach, y);
    target = position;
    // Arriving from another page: morph straight there instead of through every scene.
    if (!jump && Math.abs(target - t) > 4)
      jump = { from: Math.round(t), to: Math.round(target), at: now };
  } else {
    target = pinned;
  }

  if (jump) {
    const progress = clamp((now - jump.at) / 850);
    stage.from = jump.from;
    stage.to = jump.to;
    stage.mix = smooth(0, 1, progress);
    if (progress === 1) {
      t = jump.to;
      // Without this, the last frame would show the scene after the old one.
      stage.from = stage.to = jump.to;
      stage.mix = 0;
      jump = null;
    }
  } else {
    t += (target - t) * (1 - Math.exp(-11 * delta));
    if (Math.abs(target - t) < 0.0004) t = target;
    stage.from = Math.min(scenes.length - 1, Math.floor(t));
    stage.to = Math.min(scenes.length - 1, stage.from + 1);
    stage.mix = t - stage.from;
  }
  stage.form += (stage.formTarget - stage.form) * (1 - Math.exp(-3.4 * delta));

  // The header steps aside while the visitor reads down a text section.
  if (Math.abs(y - lastY) > 3) {
    const inside = flow.some(
      ({ top, bottom }) => y > top - 90 && y < bottom - 60,
    );
    // Coming back up, it lies on the text, so it brings its own background.
    if (inside !== over) {
      over = inside;
      document.documentElement.toggleAttribute("data-over", over);
    }
    const next = y > lastY && inside;
    if (next !== away) {
      away = next;
      document.documentElement.toggleAttribute("data-away", away);
    }
    lastY = y;
  }

  let cover = 0;
  for (const area of reading)
    cover = Math.max(
      cover,
      area.strength *
        smooth(area.top - height * 0.75, area.top - height * 0.2, y) *
        (1 - smooth(area.bottom - height * 0.7, area.bottom - height * 0.2, y)),
    );
  stage.fade = 1 - cover;

  const near = stage.mix < 0.5 ? stage.from : stage.to;
  const still = stage.mix < 0.04 || stage.mix > 0.96;
  if (still && near !== settled && Math.abs(target - near) < 0.1) {
    settled = near;
    setTone(scenes[near].tone);
    if (soundOn() && now > quietUntil && scenes[near].sound) {
      quietUntil = now + 500;
      void play(scenes[near].sound!, 0.5);
    }
  }
  if (!still && !moving && stage.entered) void play("morph", 0.45);
  moving = !still;
  return near;
}

let lastGround = "";
export function paintStage() {
  const { from, to, mix } = stage;
  const ground = blend(grounds[from], grounds[to], smooth(0.2, 0.8, mix));
  if (ground !== lastGround) {
    lastGround = ground;
    const root = document.documentElement.style;
    root.setProperty("--ground", ground);
    root.setProperty(
      "--ink",
      blend(inks[from], inks[to], smooth(0.4, 0.6, mix)),
    );
  }
  const y = window.scrollY;
  for (const { element, top, length } of runs)
    if (y > top - 2 * length && y < top + 2 * length)
      element.style.setProperty("--p", clamp((y - top) / length).toFixed(4));
  const position = jump ? (mix < 0.5 ? from : to) : from + mix;
  for (const act of articles) {
    const d = clamp(position - act.index, -1, 1);
    if (d === act.last) continue;
    act.last = d;
    const shown = Math.abs(d) < 0.5;
    act.element.style.setProperty("--d", d.toFixed(4));
    act.element.toggleAttribute("data-on", shown);
  }
}
