import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from "three";

/** Pixels along each side of a relief. */
const size = 512;
/** How much of the relief its longest side fills. The rest is room to melt into. */
const fill = 0.84;
const far = 1e6;

/** Distance to the nearest marked pixel, squared, along one line (Felzenszwalb). */
function sweep(line: Float32Array, out: Float32Array, n: number) {
  const at = new Int32Array(n);
  const edge = new Float32Array(n + 1);
  let k = 0;
  edge[0] = -Infinity;
  edge[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const v = at[k];
      s = (line[q] + q * q - line[v] - v * v) / (2 * (q - v));
    } while (s <= edge[k] && --k > -1);
    at[++k] = q;
    edge[k] = s;
    edge[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (edge[k + 1] < q) k++;
    out[q] = (q - at[k]) ** 2 + line[at[k]];
  }
}

function distances(mask: Uint8ClampedArray, inside: boolean) {
  const field = new Float32Array(size * size);
  for (let i = 0; i < field.length; i++)
    field[i] = mask[i] > 127 === inside ? far : 0;
  const line = new Float32Array(size);
  const out = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) line[y] = field[y * size + x];
    sweep(line, out, size);
    for (let y = 0; y < size; y++) field[y * size + x] = out[y];
  }
  for (let y = 0; y < size; y++) {
    line.set(field.subarray(y * size, (y + 1) * size));
    sweep(line, out, size);
    field.set(out, y * size);
  }
  return field;
}

/** Three box blurs in a row, which is close to a soft round one. */
function blur(source: Float32Array, radius: number) {
  let from = source.slice();
  let to = new Float32Array(source.length);
  const width = radius * 2 + 1;
  for (let pass = 0; pass < 6; pass++) {
    const [step, line] = pass % 2 ? [size, 1] : [1, size];
    for (let k = 0; k < size; k++) {
      const start = k * line;
      let sum = 0;
      for (let i = -radius; i <= radius; i++)
        sum += from[start + Math.max(0, i) * step];
      for (let i = 0; i < size; i++) {
        to[start + i * step] = sum / width;
        sum +=
          from[start + Math.min(size - 1, i + radius + 1) * step] -
          from[start + Math.max(0, i - radius) * step];
      }
    }
    [from, to] = [to, from];
  }
  return from;
}

export type Relief = DataTexture;

/**
 * What liquid metal needs to know about an object: how far each point is from
 * its outline, how high it stands, and the light of the picture it came from.
 */
function cast(mask: Uint8ClampedArray, light: Uint8ClampedArray): Relief {
  const inner = distances(mask, true);
  const outer = distances(mask, false);
  const solid = new Float32Array(size * size);
  for (let i = 0; i < solid.length; i++) solid[i] = mask[i] / 255;
  const near = blur(solid, 5);
  const wide = blur(solid, 17);
  const data = new Uint16Array(size * size * 4);
  const half = DataUtils.toHalfFloat;
  for (let i = 0; i < solid.length; i++) {
    const deep = Math.sqrt(inner[i]);
    const away = Math.sqrt(outer[i]);
    const bevel = Math.min(1, deep / 9);
    const round =
      Math.max(0, near[i] * 2 - 1) * 0.35 + Math.max(0, wide[i] * 2 - 1) * 0.65;
    data[i * 4] = half(((deep - away) * 2) / size);
    data[i * 4 + 1] = half(
      Math.sqrt(1 - (1 - bevel) ** 2) * 0.3 + Math.sqrt(round) * 0.7,
    );
    data[i * 4 + 2] = half(light[i] / 255);
    data[i * 4 + 3] = half(1);
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

export async function picture(src: string) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
}

const sheet = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  // Textures count from the bottom up.
  context.translate(0, size);
  context.scale(1, -1);
  return context;
};

/**
 * The picture of the line follower leaves its wheels plain blue. Each is an
 * ellipse, so a tyre, a rim and spokes are painted in its own flat plane.
 */
function fitWheels(data: Uint8ClampedArray, light: Uint8ClampedArray) {
  const blue = (i: number) =>
    data[i * 4 + 2] > 110 && data[i * 4] < 90 && data[i * 4 + 1] < 90;
  const seen = new Uint8Array(size * size);
  for (let first = 0; first < seen.length; first++) {
    if (seen[first] || !blue(first)) continue;
    const part = [first];
    seen[first] = 1;
    for (let k = 0; k < part.length; k++)
      for (const next of [
        part[k] - 1,
        part[k] + 1,
        part[k] - size,
        part[k] + size,
      ])
        if (!seen[next] && blue(next)) {
          seen[next] = 1;
          part.push(next);
        }
    if (part.length < 300) continue;
    const n = part.length;
    const [mx, my] = part
      .reduce(([x, y], i) => [x + (i % size), y + Math.floor(i / size)], [0, 0])
      .map((sum) => sum / n);
    let [xx, yy, xy] = [0, 0, 0];
    for (const i of part) {
      const [x, y] = [(i % size) - mx, Math.floor(i / size) - my];
      xx += (x * x) / n;
      yy += (y * y) / n;
      xy += (x * y) / n;
    }
    // Undo the ellipse: every point becomes its place on a round wheel.
    const a = Math.sqrt(xx);
    const b = xy / a;
    const c = Math.sqrt(Math.max(1, yy - b * b));
    for (const i of part) {
      const u = ((i % size) - mx) / a / 2;
      const v = (Math.floor(i / size) - my - b * u * 2) / c / 2;
      const r = Math.hypot(u, v);
      const angle = Math.atan2(v, u);
      let shade = 40 + 26 * Number(Math.sin(angle * 34) > 0);
      if (r < 0.84) shade = 26;
      if (r < 0.72) shade = 225;
      if (r < 0.62) shade = Math.abs(Math.sin(angle * 2.5)) < 0.36 ? 205 : 22;
      if (r < 0.24) shade = 235;
      if (r < 0.1) shade = 60;
      light[i] = shade;
    }
  }
}

/** An object that was photographed on black. */
export async function castObject(src: string) {
  const image = await picture(src);
  const context = sheet();
  const scale = (size * fill) / Math.max(image.width, image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  context.fillRect(0, 0, size, size);
  context.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
  const { data } = context.getImageData(0, 0, size, size);
  const light = new Uint8ClampedArray(size * size);
  for (let i = 0; i < light.length; i++)
    light[i] = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2] * 0.45);
  fitWheels(data, light);
  // Black that can be reached from outside is backdrop. Other black is shadow.
  const mask = new Uint8ClampedArray(size * size).fill(255);
  const queue = new Int32Array(size * size);
  let [head, tail] = [0, 0];
  const visit = (i: number) => {
    if (mask[i] === 0 || light[i] > 20) return;
    mask[i] = 0;
    queue[tail++] = i;
  };
  for (let k = 0; k < size; k++) {
    visit(k);
    visit(size * (size - 1) + k);
    visit(k * size);
    visit(k * size + size - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % size;
    if (x > 0) visit(i - 1);
    if (x < size - 1) visit(i + 1);
    if (i >= size) visit(i - size);
    if (i < size * (size - 1)) visit(i + size);
  }
  // Gaps that are closed in, as between the chains of the scales.
  for (let i = 0; i < mask.length; i++) if (light[i] < 5) mask[i] = 0;
  return cast(mask, light);
}

/** A year of days: every column is one day, oldest on the left. */
export function castYear(counts: number[]) {
  const context = sheet();
  const most = Math.max(1, ...counts);
  const span = size * 0.94;
  const wide = span / Math.max(1, counts.length);
  const base = size * 0.36;
  context.fillStyle = "#fff";
  context.beginPath();
  context.roundRect(size * 0.03, size - base, span, size * 0.022, 5);
  counts.forEach((count, i) => {
    if (!count) return;
    const tall = 5 + (count / most) ** 0.62 * size * 0.34;
    context.roundRect(
      size * 0.03 + i * wide,
      size - base - tall,
      Math.max(1.4, wide * 0.92),
      tall + 4,
      1,
    );
  });
  context.fill();
  const { data } = context.getImageData(0, 0, size, size);
  const mask = new Uint8ClampedArray(size * size);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3];
  return cast(mask, new Uint8ClampedArray(size * size).fill(150));
}

/** Nothing at all: an object that turns into this pulls together into a drop, and is gone. */
export function castNothing() {
  const data = new Uint16Array(4);
  [-0.35, 0, 0.5, 1].forEach(
    (value, i) => (data[i] = DataUtils.toHalfFloat(value)),
  );
  const texture = new DataTexture(data, 1, 1, RGBAFormat, HalfFloatType);
  texture.needsUpdate = true;
  return texture;
}
