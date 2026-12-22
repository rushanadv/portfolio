import type { ContributionDay } from "./contributionData";
import { site } from "@/content/site";
import type { Scene } from "@/content/scenes";

export interface Shape {
  /** x, y, z, size for each character. */
  place: Float32Array;
  color: Uint8Array;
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

async function pixels(src: string, size: number) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = size / Math.max(image.width, image.height);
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
];

/** Fill the remaining characters with loose text around the shape, then deal them out in random order. */
function finish(dots: Dot[], count: number, scene: Scene): Shape {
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
    ]);
  }
  for (let i = dots.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [dots[i], dots[j]] = [dots[j], dots[i]];
  }
  const place = new Float32Array(count * 4);
  const color = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const dot = dots[i];
    place.set(dot.slice(0, 4), i * 4);
    color.set(dot.slice(4), i * 3);
  }
  return { place, color };
}

/** Typeset an image: one character per cell on a regular grid, like lines of text. */
async function fromImage(scene: Scene, count: number): Promise<Shape> {
  const portrait = scene.shape === "portrait";
  const size = 512;
  const [image, depth] = await Promise.all([
    pixels(portrait ? site.portrait : `/img/objects/${scene.shape}.webp`, size),
    portrait ? pixels(site.portraitDepth, size) : null,
  ]);
  const { width, height, data } = image;
  const luma = (i: number) =>
    (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
  const inside = (i: number) => (depth ? depth.data[i] > 34 : luma(i) > 0.055);
  let area = 0;
  for (let i = 0; i < data.length; i += 4) if (inside(i)) area++;
  const cell = Math.sqrt(area / (count * 0.95));
  const unit = 2 / Math.max(width, height);
  const lo = rgb(scene.lo);
  const hi = rgb(scene.hi);
  const dots: Dot[] = [];
  for (let y = cell / 2; y < height; y += cell)
    for (let x = cell / 2; x < width; x += cell) {
      if (dots.length >= count) break;
      const i = (Math.floor(y) * width + Math.floor(x)) * 4;
      if (!inside(i)) continue;
      const light = luma(i);
      const px = (x - width / 2) * unit;
      const py = (height / 2 - y) * unit;
      if (depth) {
        // Keep the photograph's own colour, with the shadows lifted so hair stays readable.
        const lift = (v: number) =>
          Math.min(255, 26 + Math.pow(v / 255, 0.82) * 255 * 1.12);
        dots.push([
          px,
          py,
          (depth.data[i] / 255 - 0.55) * 0.75,
          cell * unit * (1.15 + light * 0.75),
          lift(data[i]),
          lift(data[i + 1]),
          lift(data[i + 2]),
        ]);
      } else {
        const tone = Math.min(1, Math.pow(light, 0.8) * 1.15);
        dots.push([
          px,
          py,
          (light - 0.4) * 0.22,
          cell * unit * (0.75 + tone * 1.05),
          lo[0] + (hi[0] - lo[0]) * tone,
          lo[1] + (hi[1] - lo[1]) * tone,
          lo[2] + (hi[2] - lo[2]) * tone,
        ]);
      }
    }
  return finish(dots, count, scene);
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
  return fromImage(scene, count);
}
