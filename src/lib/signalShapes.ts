type Point = [number, number, number];

const tau = 2 * Math.PI;
const frac = (value: number) => value - Math.floor(value);

export function signalRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function cloud(
  count: number,
  seed: number,
  point: (i: number, t: number, rand: () => number) => Point,
) {
  const random = signalRandom(seed);
  const points = Array.from({ length: count }, (_, i) => {
    const p = point(i, (i + 0.5) / count, random);
    // Shared cylindrical ordering, grouped into angular bands before sorting by height.
    const sector = Math.floor(((Math.atan2(p[2], p[0]) + Math.PI) / tau) * 96);
    return { p, key: sector * 4 + p[1] };
  });
  points.sort((a, b) => a.key - b.key);
  const flat = new Float32Array(count * 3);
  points.forEach(({ p }, i) => flat.set(p, i * 3));
  return flat;
}

export function originShape(count: number) {
  return cloud(count, 0x0106, (i, t, random) => {
    const band = Math.floor(t * 43);
    const latitude = ((band + 0.5) / 43 - 0.5) * Math.PI;
    const theta = tau * frac(i * 0.61803398875);
    const noise = 0.032 * Math.sin(theta * 8 + latitude * 11);
    const radius = 0.88 + noise + (random() - 0.5) * 0.075;
    return [
      radius * Math.cos(latitude) * Math.cos(theta),
      radius * Math.sin(latitude) + (random() - 0.5) * 0.022,
      radius * Math.cos(latitude) * Math.sin(theta),
    ];
  });
}

export function waveShape(count: number) {
  return cloud(count, 0x0748, (i, t, random) => {
    const x = (t * 2 - 1) * 1.03;
    const band = frac(i * 0.61803398875) - 0.5;
    return [
      x,
      0.36 * Math.sin(x * 5.5) +
        0.13 * Math.sin(x * 11 - band * 2.8) +
        band * 0.47,
      band * 0.76 + 0.19 * Math.sin(x * 4) + (random() - 0.5) * 0.05,
    ];
  });
}

export function coilShape(count: number) {
  return cloud(count, 0x0226, (i, t, random) => {
    const turn = t * tau * 3.5;
    const tube = tau * frac(i * 0.61803398875);
    const radius = 0.53 + 0.12 * Math.cos(tube) + (random() - 0.5) * 0.032;
    const y = (t * 2 - 1) * 0.78 + 0.12 * Math.sin(tube);
    const x = radius * Math.cos(turn);
    // Lean the spring so the end turns read clearly in silhouette.
    return [x * 0.92 + y * 0.39, y * 0.92 - x * 0.39, radius * Math.sin(turn)];
  });
}

export function dishShape(count: number) {
  return cloud(count, 0x0912, (i, t, random) => {
    const theta = tau * frac(i * 0.61803398875);
    let radius: number;
    let z: number;
    if (t < 0.87) {
      radius = 0.9 * Math.sqrt(t / 0.87);
      z = 0.62 * radius * radius - 0.29 + (random() - 0.5) * 0.025;
    } else {
      const feed = (t - 0.87) / 0.13;
      radius = 0.033 + 0.13 * feed ** 3;
      z = 0.05 + 0.64 * feed;
    }
    const x = radius * Math.cos(theta);
    const y = radius * Math.sin(theta);
    // The off-axis angle makes the bowl depth and feed visible together.
    return [x * 0.85 + z * 0.53, y * 0.99 + z * 0.12, z * 0.85 - x * 0.53];
  });
}

export const signalShapes = [
  originShape,
  waveShape,
  coilShape,
  dishShape,
] as const;
