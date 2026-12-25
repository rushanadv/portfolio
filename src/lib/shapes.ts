import type { ContributionDay } from "./contributionData";
import { site } from "@/content/site";
import type { Scene } from "@/content/scenes";
import { glyphFor } from "./glyphs";
import { machines, type Machine, type Mover, type Pen } from "./machines";

export interface Shape {
  /** x, y, z, size for each character. */
  place: Float32Array;
  /** Red, green, blue, and which character it is. */
  color: Uint8Array;
  machine?: Machine;
  /** Writes the moving characters, which come first, into `place`. */
  move?: (place: Float32Array, time: number) => void;
  moving?: number;
}

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `exact` also enlarges, for two pictures that must match. */
export async function pixels(src: string, size: number, exact = false) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const full = size / Math.max(image.width, image.height);
  const scale = exact ? full : Math.min(1, full);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

type Dot = [
  x: number,
  y: number,
  z: number,
  size: number,
  r: number,
  g: number,
  b: number,
  glyph: number,
];

/** Where in the text each character stands, from first to last. The same for every shape. */
const standing = Float32Array.from({ length: 32000 }, random(29));

/**
 * Puts characters in lines, from the top left, and says which slot each gets.
 * A slot holds the same place in every shape, so one object's lines of text
 * become the next one's, though the slots themselves are in random order.
 */
function typeset<T>(items: T[], at: (item: T) => number[], first = 0) {
  const lines = 56;
  const spots = items.map((item) => ({ item, at: at(item) }));
  spots.sort((a, b) => b.at[1] - a.at[1]);
  const long = Math.ceil(spots.length / lines);
  const sorted: T[] = [];
  for (let i = 0; i < spots.length; i += long)
    sorted.push(
      ...spots
        .slice(i, i + long)
        .sort((a, b) => a.at[0] - b.at[0])
        .map(({ item }) => item),
    );
  const slots = Array.from(items, (_, i) => i).sort(
    (a, b) => standing[first + a] - standing[first + b],
  );
  const placed = new Array<T>(items.length);
  slots.forEach((slot, i) => (placed[slot] = sorted[i]));
  return placed;
}

/** Fill the remaining characters with loose text around the shape, then deal them all out. */
function finish(loose: Dot[], count: number, scene: Scene, first = 0): Shape {
  let dots = loose;
  const next = random(count + dots.length);
  const [r, g, b] = rgb(scene.lo);
  while (dots.length < count) {
    const far = next();
    dots.push([
      (next() - 0.5) * 5.2,
      (next() - 0.5) * 3,
      -0.4 - far * 1.4,
      0.012 + next() * 0.012,
      r,
      g,
      b,
      Math.floor(next() * 64),
    ]);
  }
  dots = typeset(dots, (dot) => dot, first);
  const place = new Float32Array(count * 4);
  const color = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const dot = dots[i];
    place.set(dot.slice(0, 4), i * 4);
    color.set(dot.slice(4), i * 4);
  }
  return { place, color };
}

/**
 * Typeset an image: one character per cell on a regular grid, like lines of
 * text. Heavier characters are likelier where there is more light.
 */
async function fromImage(scene: Scene, count: number): Promise<Shape> {
  const portrait = scene.shape === "portrait";
  const size = count < 15000 ? 800 : 1200;
  const [image, depth] = await Promise.all([
    pixels(
      portrait ? site.portrait : `/img/objects/${scene.shape}.webp`,
      size,
      portrait,
    ),
    portrait ? pixels(site.portraitDepth, size, true) : null,
  ]);
  const { width, height, data } = image;
  // Running totals: the average of any rectangle costs four reads.
  const row = width + 1;
  const sums = new Float64Array(row * (height + 1));
  /** The black shirt says little, so it gets half the characters and the face the rest. */
  const plainer = (y: number, light: number) =>
    !!depth && y > height * 0.68 && light < 0.13;
  let area = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0, line = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const light =
        (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
      line += light;
      sums[(y + 1) * row + x + 1] = sums[y * row + x + 1] + line;
      if (depth ? depth.data[i] > 34 : light > 0.055)
        area += plainer(y, light) ? 0.5 : 1;
    }
  const light = (x: number, y: number, half: number) => {
    const x0 = Math.max(0, Math.round(x - half));
    const y0 = Math.max(0, Math.round(y - half));
    const x1 = Math.min(width, Math.max(x0 + 1, Math.round(x + half)));
    const y1 = Math.min(height, Math.max(y0 + 1, Math.round(y + half)));
    return (
      (sums[y1 * row + x1] -
        sums[y0 * row + x1] -
        sums[y1 * row + x0] +
        sums[y0 * row + x0]) /
      Math.max(1, (x1 - x0) * (y1 - y0))
    );
  };
  const cell = Math.sqrt(area / (count * 0.95));
  const unit = 2 / Math.max(width, height);
  const lo = rgb(scene.lo);
  const hi = rgb(scene.hi);
  const dots: Dot[] = [];
  // Letters are narrow. On the face their cells are too, so no dark stripes show between them.
  const wide = cell * (depth ? 0.84 : 1);
  const high = (cell * cell) / wide;
  /** Whether hair ends here: its rim is loose strands, not a cut-out. */
  const rim = (x: number, y: number) =>
    [-1, 1].some((side) =>
      [0, 0.7].some((up) => {
        const px = Math.round(x + side * cell * 2.6 * (1 - up * 0.5));
        const py = Math.round(y - cell * 2.6 * up);
        return (depth!.data[(Math.max(0, py) * width + px) * 4] ?? 0) <= 34;
      }),
    );
  let line = 0;
  for (let y = high / 2; y < height; y += high, line++)
    for (let x = wide / 2, column = 0; x < width; x += wide, column++) {
      if (dots.length >= count) break;
      const i = (Math.floor(y) * width + Math.floor(x)) * 4;
      const plain = light(x, y, cell / 2);
      if (depth ? depth.data[i] <= 34 : plain <= 0.055) continue;
      const shirt = plainer(y, plain);
      if (shirt && (line + column) % 2) continue;
      if (depth && y < height * 0.55 && plain < 0.2 && rim(x, y))
        if (Math.random() > 0.12 + plain * 2.6) continue;
      // Push each cell away from its surroundings, so features stay crisp.
      const crisp = Math.max(
        0,
        plain + (plain - light(x, y, cell * 3.5)) * (depth ? 0.4 : 0.3),
      );
      const px = (x - width / 2) * unit;
      const py = (height / 2 - y) * unit;
      if (depth) {
        // Keep the photograph's own colour, with the shadows lifted so hair stays readable.
        const lifted = 0.09 + Math.pow(crisp, 0.82) * 1.12;
        // One gain for all three channels, so bright skin keeps its hue.
        const gain = Math.min(
          lifted / Math.max(0.02, plain),
          255 / Math.max(1, data[i], data[i + 1], data[i + 2]),
        );
        // The photo is warm; pulled a little toward its own grey, skin stays skin.
        const grey = plain * 255;
        const lift = (v: number) => (v + (grey - v) * 0.14) * gain;
        dots.push([
          px,
          py,
          (depth.data[i] / 255 - 0.55) * 0.75,
          cell * unit * (1.32 + crisp * 0.62) * (shirt ? 1.25 : 1),
          lift(data[i]),
          lift(data[i + 1]),
          lift(data[i + 2]),
          glyphFor(0.3 + crisp * 1.15),
        ]);
      } else {
        const tone = Math.min(1, Math.pow(crisp, 0.8) * 1.15);
        dots.push([
          px,
          py,
          (plain - 0.4) * 0.22,
          cell * unit * (0.85 + tone * 0.92),
          lo[0] + (hi[0] - lo[0]) * tone,
          lo[1] + (hi[1] - lo[1]) * tone,
          lo[2] + (hi[2] - lo[2]) * tone,
          glyphFor(0.12 + tone),
        ]);
      }
    }
  return finish(dots, count, scene);
}

/** Typeset a robot: its moving parts are characters that know where they belong each frame. */
function fromMachine(
  scene: Scene,
  count: number,
  machine: Machine,
  { width, height, data }: ImageData,
): Shape {
  const lo = rgb(scene.lo);
  const hi = rgb(scene.hi);
  const zoom = 1280 / width;
  const tall = height * zoom;
  const movers = new Map<Dot, Mover>();
  const still: Dot[] = [];
  const dotAt = (x: number, y: number, tone: number, cell: number): Dot => [
    (x - 640) / 640,
    (tall / 2 - y) / 640,
    (tone - 0.4) * 0.12,
    (cell / 640) * (0.75 + tone * 1.05),
    lo[0] + (hi[0] - lo[0]) * tone,
    lo[1] + (hi[1] - lo[1]) * tone,
    lo[2] + (hi[2] - lo[2]) * tone,
    glyphFor(0.12 + tone),
  ];
  machine.see?.((x, y) => {
    const px = Math.floor(x / zoom);
    const py = Math.floor(y / zoom);
    if (px < 0 || py < 0 || px >= width || py >= height) return "";
    const i = (py * width + px) * 4;
    if (data[i + 2] > data[i] + 90) return "wheel";
    return data[i] > 6 ? "body" : "";
  });
  // A rough pass counts the characters; the next one is spaced to use them all.
  let cell = 14;
  for (let pass = 0; pass < 6; pass++) {
    movers.clear();
    still.length = 0;
    for (let y = cell / 2; y < tall; y += cell)
      for (let x = cell / 2; x < 1280; x += cell) {
        const i = (Math.floor(y / zoom) * width + Math.floor(x / zoom)) * 4;
        const light =
          (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) /
          255;
        if (!(light > 0.055)) continue;
        const role = machine.adopt(x, y);
        if (role === false) continue;
        const tone = Math.min(1, Math.pow(light, 0.8) * 1.15);
        const dot = dotAt(x, y, tone, cell);
        if (role) movers.set(dot, role);
        else still.push(dot);
      }
    machine.build(
      cell,
      (tone, mover) => movers.set(dotAt(0, 0, tone, cell), mover),
      count < 12000,
    );
    const used = (movers.size + still.length) / (count * 0.95);
    if (pass > 0 && used <= 1) break;
    cell *= Math.sqrt(used) * (pass > 0 ? 1.01 : 1);
  }
  const pen: Pen = { x: 0, y: 0, size: 1 };
  machine.tick(0);
  const order = typeset([...movers.keys()], (dot) => {
    movers.get(dot)!(pen);
    return [pen.x, -pen.y];
  });
  const rest = finish(still, count - order.length, scene, order.length);
  const place = new Float32Array(count * 4);
  const color = new Uint8Array(count * 4);
  const sizes = new Float32Array(order.length);
  order.forEach((dot, i) => {
    place.set(dot.slice(0, 4), i * 4);
    color.set(dot.slice(4), i * 4);
    sizes[i] = dot[3];
  });
  place.set(rest.place, order.length * 4);
  color.set(rest.color, order.length * 4);
  const run = order.map((dot) => movers.get(dot)!);
  const move = (out: Float32Array, time: number) => {
    machine.tick(time);
    for (let i = 0; i < run.length; i++) {
      run[i](pen);
      out[i * 4] = (pen.x - 640) / 640;
      out[i * 4 + 1] = (tall / 2 - pen.y) / 640;
      out[i * 4 + 3] = sizes[i] * pen.size;
    }
  };
  move(place, 0);
  return { place, color, machine, move, moving: run.length };
}

/** A year of commits as a landscape: one column per day, as tall as that day's work. */
function fromCommits(scene: Scene, count: number, days: ContributionDay[]) {
  const lo = rgb(scene.lo);
  const hi = rgb(scene.hi);
  const most = Math.max(1, ...days.map((day) => day.count));
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const step = 2 / 53;
  const heights = days.map((day) =>
    day.count ? 2 + Math.round(Math.pow(day.count / most, 0.7) * 30) : 1,
  );
  const total = heights.reduce((sum, n) => sum + n, 0) || 1;
  const grid = Math.max(
    2,
    Math.min(5, Math.floor(Math.sqrt((count * 0.9) / total))),
  );
  const dots: Dot[] = [];
  const tilt = 0.5;
  days.forEach((_, d) => {
    const week = Math.floor((d + offset) / 7);
    const row = (d + offset) % 7;
    for (let level = 0; level < heights[d]; level++)
      for (let a = 0; a < grid; a++)
        for (let b = 0; b < grid; b++) {
          if (dots.length >= count) return;
          const x = (week - 26 + ((a + 0.5) / grid - 0.5) * 0.86) * step;
          const z = (row - 3 + ((b + 0.5) / grid - 0.5) * 0.86) * step * 1.7;
          const y = level * 0.0155;
          const tone =
            heights[d] === 1 ? 0.05 : 0.25 + (0.75 * level) / heights[d];
          dots.push([
            x,
            y * Math.cos(tilt) - z * Math.sin(tilt) - 0.12,
            z * Math.cos(tilt) + y * Math.sin(tilt),
            heights[d] === 1 ? 0.011 : 0.0165,
            lo[0] + (hi[0] - lo[0]) * tone,
            lo[1] + (hi[1] - lo[1]) * tone,
            lo[2] + (hi[2] - lo[2]) * tone,
            glyphFor(0.3 + tone * 0.7),
          ]);
        }
  });
  return finish(dots, count, scene);
}

export async function buildShape(
  scene: Scene,
  count: number,
  days: ContributionDay[],
): Promise<Shape> {
  if (scene.shape === "dust") return finish([], count, scene);
  if (scene.shape === "commits") return fromCommits(scene, count, days);
  const machine = machines[scene.shape];
  if (machine)
    return fromMachine(
      scene,
      count,
      machine(),
      await pixels(`/img/objects/${scene.shape}.webp`, 640),
    );
  return fromImage(scene, count);
}
