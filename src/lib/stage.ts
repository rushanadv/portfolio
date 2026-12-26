import { scenes, sceneIndex } from "@/content/scenes";
import { play, setTone, soundOn } from "./sound";

/**
 * One number drives the whole site: `t`, the position in the scene list.
 * Scroll sets it on the home page; other pages pin it to a single scene.
 */
export const stage = {
  /** The page is the list of all work, so objects stand to the right of it. */
  listed: false,
  from: 0,
  to: 0,
  mix: 0,
  /** How far the paint of the next scene has been pulled across, from 0 to 1. */
  sweep: 0,
  /** 0 is nothing yet, 1 is everything in its place. */
  form: 0.2,
  formTarget: 0.95,
  /** Fades the picture's objects behind reading sections. */
  fade: 1,
  velocity: 0,
  /** Power of the robot in the way into the game. */
  throttle: 1,
  /** How much of the introduction has been read, from 0 to 1. */
  read: 0,
  /** Asks for a look at the real thing, as pressing and holding does. */
  peek: false,
  /** The song station lies over the page. */
  station: false,
  /** Letters the visitor has written that reach the face this frame. */
  strikes: [] as { letter: string; x: number; y: number }[],
  entered: false,
};

/** The scene of the choice, the object it shows, and the one the visitor points at. */
const choose = sceneIndex("choose");
let choice = choose;
let wish = choose;
let swap: { from: number; to: number; at: number } | null = null;
/** The scenes in scroll order, whichever object the choice shows. */
const road = { from: 0, to: 0, mix: 0 };

let t = 0;
let target = 0;
let jump: {
  from: number;
  to: number;
  at: number;
  /** Colours blend in place, for changes that leave the words where they are. */
  soft?: boolean;
  done?: () => void;
} | null = null;
/** A page that is being covered, and stays hidden until the next one is here. */
let leaving: HTMLElement | null = null;
let arriving = false;
let pinned: number | null = null;
/** The next scene arrives while the page scrolls from `start` to `end`. */
let marks: { index: number; start: number; end: number }[] = [];
/** Where each section is complete, from the top of the page down. */
export const stops = {
  list: [] as { from: number; to: number; slow?: boolean }[],
};
let articles: { index: number; element: HTMLElement; last: number }[] = [];
let papers: { index: number; element: HTMLElement; shown: number }[] = [];
let header: HTMLElement | null = null;
let reading: { top: number; bottom: number; strength: number }[] = [];
let flow: { top: number; bottom: number }[] = [];
let runs: { element: HTMLElement; top: number; length: number }[] = [];
let away = false;
let over = false;
let lastY = 0;
/** The page has just jumped, which is not reading down. */
let jumped = false;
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
  marks = [];
  stops.list = [];
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-scene], [data-flow='']",
  )) {
    const from = Math.round(box(element).top + y);
    const to = Math.round(box(element).bottom + y - height);
    const before = stops.list.at(-1)?.to ?? from - height;
    if (element.dataset.scene)
      marks.push({
        index: sceneIndex(element.dataset.scene),
        start: Math.min(before, from - 1),
        end: from,
      });
    const long = element.dataset.flow === "";
    stops.list.push({
      from,
      to: long ? Math.max(from, to) : from,
      slow: element.dataset.slow === "",
    });
  }
  // Pages with one scene scroll as they like.
  stage.listed = !!document.querySelector(".index");
  if (document.querySelector("[data-pin]")) stops.list = [];
  articles = [...document.querySelectorAll<HTMLElement>("[data-act]")].map(
    (element) => ({
      index: sceneIndex(element.dataset.act!),
      element,
      last: NaN,
    }),
  );
  header = document.querySelector<HTMLElement>(".header");
  // Every section keeps its own colours, so its words can lie next to another's.
  const old = new Map(papers.map((paper) => [paper.element, paper]));
  papers = [
    ...document.querySelectorAll<HTMLElement>(
      "[data-act]:not(.tick), [data-scene]:not(.work-steps > *):not(:has([data-act])), main[data-pin]",
    ),
  ].map((element) => {
    const { act, scene, pin } = element.dataset;
    const index = sceneIndex((act ?? scene ?? pin)!);
    if (!pin) {
      element.style.setProperty("--ground", scenes[index].ground);
      element.style.setProperty("--ink", scenes[index].ink);
      element.style.color = "var(--ink)";
    }
    return old.get(element) ?? { index, element, shown: 1 };
  });
  runs = [...document.querySelectorAll<HTMLElement>("[data-progress]")].map(
    (element) => ({
      element,
      // It is well on its way by the time the page comes to rest there.
      top: box(element).top + y - height * 0.7,
      length: Math.max(1, box(element).height - height * 0.3),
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

/** The scene that is on stage, or about to be. */
const current = () =>
  jump ? (stage.mix < 0.5 ? jump.from : jump.to) : Math.round(t);

/** Every scene of the page and where it is complete, for the dial. */
export const stations = () =>
  marks.map(({ index, end }) => ({ index, id: scenes[index].id, y: end }));
/** Where the page is among them. */
export function tuned() {
  const place = (index: number) => marks.findIndex((m) => m.index === index);
  const [a, b] = [place(road.from), place(road.to)];
  return a < 0 ? 0 : a + (Math.max(a, b) - a) * road.mix;
}

/** Shows one scene, or follows the scroll again. */
export function pinScene(
  id: string | null,
  { instant = false, soft = true } = {},
) {
  pinned = id === null ? null : sceneIndex(id);
  if (pinned !== null && !stage.entered) {
    stage.entered = true;
    stage.formTarget = 1;
  }
  if (pinned === null) arriving = !instant;
  if (pinned === null || pinned === (jump?.to ?? Math.round(t))) return;
  if (instant) {
    t = target = pinned;
    jump = null;
    settled = pinned;
  } else {
    jump = { from: current(), to: pinned, at: performance.now(), soft };
  }
}

/**
 * Pulls the next scene over the page, then calls `done`.
 * The page stays hidden until `release`. Returns false if nothing can draw that.
 */
export function cover(id: string, done: () => void) {
  if (!document.documentElement.classList.contains("field-on")) return false;
  if (leaving) return true;
  leaving = document.querySelector("main");
  const from = current();
  pinned = sceneIndex(id);
  if (!stage.entered) enter();
  jump = { from, to: pinned, at: performance.now(), done };
  return true;
}

export function release() {
  if (leaving)
    leaving.style.opacity =
      leaving.style.filter =
      leaving.style.pointerEvents =
        "";
  leaving = null;
  jumped = true;
}

export function loosen(loose: boolean) {
  stage.formTarget = loose ? 0.12 : 1;
}

/** Shows the object of one kind of work on the screen that offers the three. */
export function chooseKind(id: string) {
  wish = sceneIndex(id);
}

/** Changes the object of the choice. Scrolling and page turns wait for it, and hurry it. */
function swapChoice(delta: number, now: number) {
  if (!swap && wish !== choice) {
    const there = !jump && pinned === null && Math.abs(t - choose) < 0.002;
    if (there) {
      swap = { from: choice, to: wish, at: 0 };
      void play("morph", 0.3);
    } else if (Math.abs(t - choose) >= 1) choice = wish;
  }
  if (!swap) return false;
  const hurry =
    jump || wish !== swap.to || Math.abs(target - choose) > 0.002 ? 3 : 1;
  swap.at = Math.min(1, swap.at + (delta / 0.68) * hurry);
  if (jump) jump.at = now;
  stage.from = swap.from;
  stage.to = swap.to;
  stage.mix = smooth(0, 1, swap.at);
  stage.sweep = 0;
  road.from = road.to = choose;
  road.mix = 0;
  if (swap.at === 1) {
    choice = stage.from = swap.to;
    stage.mix = 0;
    swap = null;
  }
  return true;
}

/** Called by the frame loop. Returns nothing: every reader looks at `stage`. */
export function updateStage(delta: number, now: number) {
  const y = window.scrollY;
  const height = window.innerHeight;
  if (pinned === null) {
    if (y > 40) enter();
    let position = marks.length ? marks[0].index : 0;
    for (let i = 1; i < marks.length; i++)
      position +=
        (marks[i].index - marks[i - 1].index) *
        smooth(marks[i].start, marks[i].end, y);
    target = position;
    // Arriving from another page: morph straight there instead of through every scene.
    if (!jump && Math.abs(target - t) > (arriving ? 0.6 : 4))
      jump = { from: Math.round(t), to: Math.round(target), at: now };
    arriving = false;
  } else {
    target = pinned;
  }

  const swapped = swapChoice(delta, now);
  if (swapped) {
    // The page waits.
  } else if (jump) {
    const progress = clamp((now - jump.at) / 960);
    const { done } = jump;
    stage.from = jump.from;
    stage.to = jump.to;
    stage.sweep = jump.soft ? 0 : smooth(0, 1, progress);
    stage.mix = jump.from === jump.to ? 0 : smooth(0, 1, progress);
    if (progress === 1) {
      t = jump.to;
      // Without this, the last frame would show the scene after the old one.
      stage.from = stage.to = jump.to;
      stage.mix = stage.sweep = 0;
      jump = null;
      done?.();
    }
  } else {
    t += (target - t) * (1 - Math.exp(-20 * delta));
    if (Math.abs(target - t) < 0.0004) t = target;
    stage.from = Math.min(scenes.length - 1, Math.floor(t));
    stage.to = Math.min(scenes.length - 1, stage.from + 1);
    stage.mix = t - stage.from;
    stage.sweep = stage.from === stage.to ? 0 : stage.mix;
  }
  if (!swapped) {
    road.from = stage.from;
    road.to = stage.to;
    road.mix = stage.mix;
    if (stage.from === choose) stage.from = choice;
    if (stage.to === choose) stage.to = choice;
  }
  stage.form += (stage.formTarget - stage.form) * (1 - Math.exp(-5 * delta));

  // The header steps aside while the visitor reads down a text section.
  if (jumped) {
    jumped = away = false;
    lastY = window.scrollY;
    document.documentElement.toggleAttribute("data-away", false);
  } else if (Math.abs(y - lastY) > 3) {
    const inside = flow.some(
      ({ top, bottom }) => y > top - height * 0.85 && y < bottom - 60,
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
  stage.fade = stage.station ? 1 : 1 - cover;

  const near = road.mix < 0.5 ? road.from : road.to;
  const still = road.mix < 0.04 || road.mix > 0.96;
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

const painted = new Map<HTMLElement, string>();
function colour(element: HTMLElement | null, ground: string, ink: string) {
  if (!element || painted.get(element) === ground + ink) return;
  painted.set(element, ground + ink);
  element.style.setProperty("--ground", ground);
  element.style.setProperty("--ink", ink);
}

/** Words dissolve into the paint and come out of it again. */
function show(element: HTMLElement, amount: number) {
  element.style.opacity = amount === 1 ? "" : amount.toFixed(3);
  element.style.filter =
    amount === 1 || amount === 0
      ? ""
      : `blur(${((1 - amount) * 16).toFixed(1)}px)`;
  // Unseen words stay within reach of the keyboard and of screen readers.
  element.style.pointerEvents = amount === 0 ? "none" : "";
}

function showPapers() {
  const { from, to, mix } = road;
  const out = 1 - smooth(0.02, 0.42, mix);
  const into = smooth(0.58, 0.96, mix);
  const turning = jump && !jump.soft ? jump : null;
  if (leaving) show(leaving, turning ? out : 0);
  for (const paper of papers) {
    const { index, element } = paper;
    let shown = 0;
    if (element.dataset.pin !== undefined)
      shown = turning && !leaving ? into : 1;
    // A page on its way out goes as a whole, and shows nothing new.
    else if (from === to) shown = index === from ? 1 : 0;
    else if (index === from) shown = leaving ? 1 : out;
    else if (index === to) shown = leaving ? 0 : into;
    if (shown === paper.shown) continue;
    paper.shown = shown;
    show(element, shown);
  }
}

export function paintStage() {
  const { from, to, mix } = stage;
  showPapers();
  const root = document.documentElement;
  const ground = blend(grounds[from], grounds[to], smooth(0.35, 0.65, mix));
  const ink = blend(inks[from], inks[to], smooth(0.46, 0.54, mix));
  colour(root, ground, ink);
  colour(header, ground, ink);
  const y = window.scrollY;
  for (const { element, top, length } of runs)
    if (y > top - 2 * length && y < top + 2 * length)
      element.style.setProperty("--p", clamp((y - top) / length).toFixed(4));
  for (const act of articles) {
    const d =
      act.index === road.from
        ? road.mix
        : act.index === road.to
          ? road.mix - 1
          : act.index < road.from
            ? 1
            : -1;
    if (d === act.last) continue;
    act.last = d;
    act.element.style.setProperty("--d", d.toFixed(4));
    act.element.toggleAttribute("data-on", Math.abs(d) < 0.5);
  }
}
