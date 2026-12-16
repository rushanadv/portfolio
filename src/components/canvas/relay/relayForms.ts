import { Euler, Quaternion, Vector3 } from "three";

/** One complete arrangement of every slab: position, rotation (quaternion), scale. */
export type RelayForm = {
  pos: Float32Array;
  rot: Float32Array;
  scale: Float32Array;
};

export type RelayFormName = "rest" | "scatter" | "ring";

/** Small deterministic PRNG so forms are identical on every load. */
export function relayRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyForm(count: number): RelayForm {
  const form = {
    pos: new Float32Array(count * 3),
    rot: new Float32Array(count * 4),
    scale: new Float32Array(count * 3),
  };
  for (let i = 0; i < count; i++) form.rot[i * 4 + 3] = 1;
  return form;
}

/** Every slab collapsed to nothing at the origin. */
export function restForm(count: number) {
  return emptyForm(count);
}

/** Slabs spread far behind the camera (camera looks down -z from +z), so they fly in. */
export function scatterForm(count: number, reference: RelayForm, seed = 11) {
  const random = relayRandom(seed);
  const form = emptyForm(count);
  const euler = new Euler();
  const q = new Quaternion();
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 6 + random() * 16;
    form.pos.set(
      [
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.7,
        22 + random() * 30,
      ],
      i * 3,
    );
    euler.set(random() * 6.28, random() * 6.28, random() * 6.28);
    q.setFromEuler(euler);
    form.rot.set([q.x, q.y, q.z, q.w], i * 4);
    form.scale.set(reference.scale.subarray(i * 3, i * 3 + 3), i * 3);
  }
  return form;
}

type Cluster = {
  radius: number;
  angle: number;
  arc: number;
  length: number;
  depth: number;
  twist: number;
};

/**
 * The About ring: racks of thin glyph bars on three concentric bands, facing
 * the camera. ~78% of the slabs build the racks; the rest become fine dust
 * orbiting the ring so it has depth. Instance order is shuffled, so halving the
 * draw count thins the whole ring evenly instead of deleting a side.
 */
export function ringForm(count: number, seed = 7): RelayForm {
  const random = relayRandom(seed);
  const form = emptyForm(count);
  const bands = [
    { radius: 4.55, clusters: 20, length: 0.72 },
    { radius: 3.7, clusters: 16, length: 0.58 },
    { radius: 2.95, clusters: 11, length: 0.44 },
  ];
  const clusters: Cluster[] = [];
  for (const band of bands) {
    const slot = (Math.PI * 2) / band.clusters;
    const phase = random() * slot;
    for (let c = 0; c < band.clusters; c++) {
      // Some slots stay empty so the ring has rhythm, not a uniform gear.
      if (random() < 0.16) continue;
      const fill = 0.5 + random() * 0.34;
      clusters.push({
        radius: band.radius + (random() - 0.5) * 0.18,
        angle: phase + c * slot + (random() - 0.5) * slot * 0.2,
        arc: slot * fill,
        length: band.length * (0.75 + random() * 0.5),
        depth: 0.26 + random() * 0.34,
        twist: (random() - 0.5) * 0.5,
      });
    }
  }

  // Bars are at least one glyph row thick (legible), so the count per cluster is
  // set by the pitch; extra budget stacks each rack deeper toward the camera.
  const pitch = 0.25;
  const thickness = 0.17;
  const plan = clusters.map((cluster) =>
    Math.max(3, Math.floor((cluster.arc * cluster.radius) / pitch)),
  );
  const barsPerLayer = plan.reduce((sum, bars) => sum + bars, 0);
  const rackBudget = Math.floor(count * 0.86);
  const layers = Math.max(
    1,
    Math.min(3, Math.floor(rackBudget / barsPerLayer)),
  );
  const slabs: { pos: Vector3; rot: Quaternion; scale: Vector3 }[] = [];
  const zAxis = new Vector3(0, 0, 1);
  const radial = new Vector3();
  const twist = new Quaternion();
  clusters.forEach((cluster, index) => {
    const bars = plan[index];
    const depth = cluster.depth * 0.7;
    for (let layer = 0; layer < layers; layer++) {
      for (let b = 0; b < bars; b++) {
        const a =
          cluster.angle - cluster.arc / 2 + (b + 0.5) * (cluster.arc / bars);
        radial.set(Math.cos(a), Math.sin(a), 0);
        const rot = new Quaternion().setFromAxisAngle(zAxis, a);
        twist.setFromAxisAngle(radial, cluster.twist);
        rot.premultiply(twist);
        slabs.push({
          pos: new Vector3(
            radial.x * cluster.radius,
            radial.y * cluster.radius,
            (layer - (layers - 1) / 2) * (depth + 0.06),
          ),
          rot,
          scale: new Vector3(cluster.length, thickness, depth),
        });
      }
    }
  });
  slabs.length = Math.min(slabs.length, rackBudget);

  // Dust: a little fine debris in a loose torus around the racks; the rest of
  // the budget stays hidden (scale 0) until a later form needs it.
  const dust = Math.min(count - slabs.length, Math.round(count * 0.12));
  const euler = new Euler();
  for (let d = 0; d < dust; d++) {
    const a = random() * Math.PI * 2;
    const r = 2.4 + random() * 3.4;
    const size = 0.04 + random() * 0.07;
    euler.set(random() * 6.28, random() * 6.28, random() * 6.28);
    slabs.push({
      pos: new Vector3(
        Math.cos(a) * r,
        Math.sin(a) * r,
        (random() - 0.5) * 1.6,
      ),
      rot: new Quaternion().setFromEuler(euler),
      scale: new Vector3(size, size, size),
    });
  }
  while (slabs.length < count)
    slabs.push({
      pos: new Vector3(),
      rot: new Quaternion(),
      scale: new Vector3(),
    });

  // Deterministic shuffle so a halved draw range stays even.
  for (let i = slabs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slabs[i], slabs[j]] = [slabs[j], slabs[i]];
  }
  slabs.forEach((slab, i) => {
    form.pos.set([slab.pos.x, slab.pos.y, slab.pos.z], i * 3);
    form.rot.set([slab.rot.x, slab.rot.y, slab.rot.z, slab.rot.w], i * 4);
    form.scale.set([slab.scale.x, slab.scale.y, slab.scale.z], i * 3);
  });
  return form;
}

/** Outer radius of the ring form, used to fit it to the viewport. */
export const ringExtent = 5.4;
