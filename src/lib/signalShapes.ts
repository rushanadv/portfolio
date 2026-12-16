import type { Vector3 } from "three";
import type { SignalSection } from "./signalObjectState";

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

function spherePoint(theta: number, latitude: number, radius: number): Point {
  return [
    radius * Math.cos(latitude) * Math.cos(theta),
    radius * Math.sin(latitude),
    radius * Math.cos(latitude) * Math.sin(theta),
  ];
}

function ribbonPoint(x: number, band: number, jitter: number): Point {
  return [
    x,
    0.36 * Math.sin(x * 5.5) +
      0.13 * Math.sin(x * 11 - band * 2.8) +
      band * 0.47,
    band * 0.76 + 0.19 * Math.sin(x * 4) + jitter,
  ];
}

function springPoint(t: number, tube: number, jitter: number): Point {
  const turn = t * tau * 3.5;
  const radius = 0.53 + 0.12 * Math.cos(tube) + jitter;
  const y = (t * 2 - 1) * 0.78 + 0.12 * Math.sin(tube);
  const x = radius * Math.cos(turn);
  return [x * 0.92 + y * 0.39, y * 0.92 - x * 0.39, radius * Math.sin(turn)];
}

function antennaPoint(radius: number, theta: number, z: number): Point {
  const x = radius * Math.cos(theta);
  const y = radius * Math.sin(theta);
  return [x * 0.85 + z * 0.53, y * 0.99 + z * 0.12, z * 0.85 - x * 0.53];
}

export function originShape(count: number) {
  return cloud(count, 0x0106, (i, t, random) => {
    const band = Math.floor(t * 43);
    const latitude = ((band + 0.5) / 43 - 0.5) * Math.PI;
    const theta = tau * frac(i * 0.61803398875);
    const noise = 0.032 * Math.sin(theta * 8 + latitude * 11);
    const radius = 0.88 + noise + (random() - 0.5) * 0.075;
    const p = spherePoint(theta, latitude, radius);
    p[1] += (random() - 0.5) * 0.022;
    return p;
  });
}

export function waveShape(count: number) {
  return cloud(count, 0x0748, (i, t, random) =>
    ribbonPoint(
      (t * 2 - 1) * 1.03,
      frac(i * 0.61803398875) - 0.5,
      (random() - 0.5) * 0.05,
    ),
  );
}

export function coilShape(count: number) {
  return cloud(count, 0x0226, (i, t, random) =>
    springPoint(t, tau * frac(i * 0.61803398875), (random() - 0.5) * 0.032),
  );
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
    return antennaPoint(radius, theta, z);
  });
}

export const signalShapes = [
  originShape,
  waveShape,
  coilShape,
  dishShape,
] as const;

/** Sample the same parametric surfaces for orbiting DOM hotspots. */
export function sampleSignalSurface(
  section: SignalSection,
  u: number,
  v: number,
  point: Vector3,
  normal: Vector3,
) {
  if (section === "about") {
    const latitude = (v - 0.5) * Math.PI;
    const theta = tau * u;
    const radius = 0.88 + 0.032 * Math.sin(theta * 8 + latitude * 11);
    point.set(...spherePoint(theta, latitude, radius));
    normal.copy(point).normalize();
  } else if (section === "work") {
    const x = (u * 2 - 1) * 1.03;
    const band = v - 0.5;
    const dx =
      0.36 * 5.5 * Math.cos(x * 5.5) +
      0.13 * 11 * Math.cos(x * 11 - band * 2.8);
    const db = 0.47 - 0.13 * 2.8 * Math.cos(x * 11 - band * 2.8);
    const dz = 0.76 * Math.cos(x * 4);
    point.set(...ribbonPoint(x, band, 0));
    normal.set(db * dz - 0.76 * dx, -0.76, db).normalize();
  } else if (section === "experience") {
    const turn = u * tau * 3.5;
    const tube = v * tau;
    point.set(...springPoint(u, tube, 0));
    const x = Math.cos(turn) * Math.cos(tube);
    const y = Math.sin(tube);
    normal
      .set(
        x * 0.92 + y * 0.39,
        y * 0.92 - x * 0.39,
        Math.sin(turn) * Math.cos(tube),
      )
      .normalize();
  } else {
    const theta = u * tau;
    const radius = v * 0.9;
    const x = -1.24 * radius * Math.cos(theta);
    const y = -1.24 * radius * Math.sin(theta);
    point.set(...antennaPoint(radius, theta, 0.62 * radius * radius - 0.29));
    normal.set(x * 0.85 + 0.53, y * 0.99 + 0.12, 0.85 - x * 0.53).normalize();
  }
}
