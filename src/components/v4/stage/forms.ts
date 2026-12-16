import { Euler, Quaternion, Vector3 } from "three";
import {
  relayRandom,
  restForm,
  type RelayForm,
} from "@/components/canvas/relay/relayForms";

export type { RelayForm };
export { restForm };

/**
 * Hero: a planetary ring of thin glass fins in the XZ plane, grouped into
 * racks on three bands with gaps for rhythm. The fin pitch adapts to the slab
 * budget so both quality tiers fill the same ring. Outer radius ≈ 5.3 units.
 */
export function orbitForm(count: number, seed = 7): RelayForm {
  const random = relayRandom(seed);
  const form = restForm(count);
  const bands = [
    { radius: 4.75, clusters: 18, length: 0.95, height: 0.62 },
    { radius: 3.9, clusters: 14, length: 0.74, height: 0.48 },
    { radius: 3.12, clusters: 10, length: 0.54, height: 0.36 },
  ];
  const clusters: {
    radius: number;
    angle: number;
    arc: number;
    length: number;
    height: number;
    lift: number;
  }[] = [];
  for (const band of bands) {
    const slot = (Math.PI * 2) / band.clusters;
    const phase = random() * slot;
    for (let c = 0; c < band.clusters; c++) {
      if (random() < 0.18) continue;
      clusters.push({
        radius: band.radius + (random() - 0.5) * 0.16,
        angle: phase + c * slot + (random() - 0.5) * slot * 0.2,
        arc: slot * (0.42 + random() * 0.38),
        length: band.length * (0.8 + random() * 0.4),
        height: band.height * (0.8 + random() * 0.5),
        lift: (random() - 0.5) * 0.18,
      });
    }
  }
  const budget = Math.floor(count * 0.9);
  const layers = count >= 900 ? 2 : 1;
  const arcLength = clusters.reduce((sum, c) => sum + c.arc * c.radius, 0);
  const pitch = arcLength / (budget / layers);
  const slabs: { p: Vector3; q: Quaternion; s: Vector3 }[] = [];
  const up = new Vector3(0, 1, 0);
  for (const cluster of clusters) {
    const fins = Math.max(
      2,
      Math.floor((cluster.arc * cluster.radius) / pitch),
    );
    for (let layer = 0; layer < layers; layer++) {
      const y =
        cluster.lift + (layer - (layers - 1) / 2) * (cluster.height + 0.1);
      for (let f = 0; f < fins; f++) {
        const a =
          cluster.angle - cluster.arc / 2 + (f + 0.5) * (cluster.arc / fins);
        const q = new Quaternion().setFromAxisAngle(up, -a);
        q.multiply(
          new Quaternion().setFromEuler(
            new Euler((random() - 0.5) * 0.08, 0, (random() - 0.5) * 0.05),
          ),
        );
        slabs.push({
          p: new Vector3(
            Math.cos(a) * cluster.radius,
            y,
            Math.sin(a) * cluster.radius,
          ),
          q,
          s: new Vector3(cluster.length, cluster.height, pitch * 0.42),
        });
      }
    }
  }
  slabs.length = Math.min(slabs.length, budget);
  const euler = new Euler();
  const dust = Math.min(count - slabs.length, Math.round(count * 0.08));
  for (let d = 0; d < dust; d++) {
    const a = random() * Math.PI * 2;
    const r = 3.3 + random() * 2.6;
    const size = 0.03 + random() * 0.06;
    euler.set(random() * 6.28, random() * 6.28, random() * 6.28);
    slabs.push({
      p: new Vector3(Math.cos(a) * r, (random() - 0.5) * 1.4, Math.sin(a) * r),
      q: new Quaternion().setFromEuler(euler),
      s: new Vector3(size, size, size * 2.5),
    });
  }
  while (slabs.length < count)
    slabs.push({ p: new Vector3(), q: new Quaternion(), s: new Vector3() });
  for (let i = slabs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slabs[i], slabs[j]] = [slabs[j], slabs[i]];
  }
  slabs.forEach(({ p, q, s: size }, i) => {
    p.toArray(form.pos, i * 3);
    q.toArray(form.rot, i * 4);
    size.toArray(form.scale, i * 3);
  });
  return form;
}
export const orbitExtent = 5.3;

/**
 * About: a tight block of four panels, each a rack of upright bars stacked a few
 * layers deep, echoing a server rack / a page of text. About 8 × 4.2 units.
 */
export function blockForm(count: number, seed = 21): RelayForm {
  const random = relayRandom(seed);
  const form = restForm(count);
  const slabs: { p: Vector3; q: Quaternion; s: Vector3 }[] = [];
  const panels = [
    [-2.05, 1.08],
    [2.05, 1.08],
    [-2.05, -1.08],
    [2.05, -1.08],
  ];
  const bars = 17;
  const pitch = 0.215;
  const thick = 0.13;
  const budget = Math.floor(count * 0.82);
  const layers = Math.max(
    1,
    Math.min(4, Math.floor(budget / (panels.length * bars))),
  );
  panels.forEach(([px, py], panel) => {
    const height = 1.75 + (random() - 0.5) * 0.25;
    const lean = (random() - 0.5) * 0.12;
    for (let layer = 0; layer < layers; layer++) {
      for (let b = 0; b < bars; b++) {
        if (random() < 0.06) continue;
        const x = px + (b - (bars - 1) / 2) * pitch;
        const z = (layer - (layers - 1) / 2) * 0.42 + (random() - 0.5) * 0.05;
        const h = height * (0.92 + random() * 0.08);
        const q = new Quaternion().setFromEuler(
          new Euler(0, (random() - 0.5) * 0.06, lean * (panel % 2 ? -1 : 1)),
        );
        slabs.push({
          p: new Vector3(x, py + (random() - 0.5) * 0.04, z),
          q,
          s: new Vector3(thick, h, 0.3),
        });
      }
    }
  });
  slabs.length = Math.min(slabs.length, budget);
  // A few loose shards drifting around the block.
  const euler = new Euler();
  const loose = Math.min(count - slabs.length, Math.round(count * 0.08));
  for (let i = 0; i < loose; i++) {
    euler.set(random() * 6.28, random() * 6.28, random() * 6.28);
    const size = 0.05 + random() * 0.09;
    slabs.push({
      p: new Vector3(
        (random() - 0.5) * 11,
        (random() - 0.5) * 6,
        (random() - 0.5) * 3,
      ),
      q: new Quaternion().setFromEuler(euler),
      s: new Vector3(size, size * (1 + random() * 3), size),
    });
  }
  while (slabs.length < count)
    slabs.push({ p: new Vector3(), q: new Quaternion(), s: new Vector3() });
  for (let i = slabs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slabs[i], slabs[j]] = [slabs[j], slabs[i]];
  }
  slabs.forEach(({ p, q, s }, i) => {
    p.toArray(form.pos, i * 3);
    q.toArray(form.rot, i * 4);
    s.toArray(form.scale, i * 3);
  });
  return form;
}
export const blockExtent = { width: 8.6, height: 4.4 };

/**
 * Every slab thrown past the camera. `scale` is the group's current world scale,
 * so the scatter lands behind the camera whatever station it leaves from.
 */
export function scatterForm(
  count: number,
  reference: RelayForm,
  groupScale: number,
  cameraZ: number,
  /** Inverse of the group's world rotation, so "toward the camera" is world +z. */
  inverse: Quaternion,
  seed = 11,
) {
  const random = relayRandom(seed);
  const form = restForm(count);
  const euler = new Euler();
  const q = new Quaternion();
  const k = 1 / Math.max(groupScale, 0.001);
  const v = new Vector3();
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 4 + random() * 14;
    v.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * 0.7,
      cameraZ + 4 + random() * 30,
    )
      .applyQuaternion(inverse)
      .multiplyScalar(k)
      .toArray(form.pos, i * 3);
    euler.set(random() * 6.28, random() * 6.28, random() * 6.28);
    q.setFromEuler(euler);
    form.rot.set([q.x, q.y, q.z, q.w], i * 4);
    form.scale.set(reference.scale.subarray(i * 3, i * 3 + 3), i * 3);
  }
  return form;
}
