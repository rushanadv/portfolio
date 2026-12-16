import { Euler, Quaternion, Vector3 } from "three";

/** One complete arrangement of every pane: position, rotation (quaternion), scale. */
export type GlassForm = {
  pos: Float32Array;
  rot: Float32Array;
  scale: Float32Array;
};

function emptyForm(count: number): GlassForm {
  const form: GlassForm = {
    pos: new Float32Array(count * 3),
    rot: new Float32Array(count * 4),
    scale: new Float32Array(count * 3),
  };
  for (let i = 0; i < count; i++) form.rot[i * 4 + 3] = 1;
  return form;
}

export function restForm(count: number): GlassForm {
  return emptyForm(count);
}

/**
 * Hero (`orbit`): 64–96 thick architectural glass panes arranged in two
 * rhythmic concentric rings around the portrait. Outer radius ≈ 5.15 units.
 */
export function orbitForm(count: number): GlassForm {
  const form = emptyForm(count);
  const up = new Vector3(0, 1, 0);
  const outerCount = Math.ceil(count * 0.58);
  const innerCount = count - outerCount;
  const items: { p: Vector3; q: Quaternion; s: Vector3 }[] = [];

  for (let i = 0; i < outerCount; i++) {
    const clusterGap = Math.floor(i / 6) * 0.14;
    const a = (i / outerCount) * Math.PI * 2 + clusterGap * 0.12;
    const r = 4.65;
    const q = new Quaternion()
      .setFromAxisAngle(up, -a + 0.34)
      .multiply(new Quaternion().setFromEuler(new Euler(0.18, 0, 0.08)));
    items.push({
      p: new Vector3(Math.cos(a) * r, Math.sin(a * 2) * 0.16, Math.sin(a) * r),
      q,
      s: new Vector3(0.92, 0.54, 0.14),
    });
  }
  for (let i = 0; i < innerCount; i++) {
    const a = (i / innerCount) * Math.PI * 2 + 0.22;
    const r = 3.6;
    const q = new Quaternion()
      .setFromAxisAngle(up, -a - 0.24)
      .multiply(new Quaternion().setFromEuler(new Euler(-0.14, 0, -0.06)));
    items.push({
      p: new Vector3(
        Math.cos(a) * r,
        -0.22 + Math.cos(a * 3) * 0.14,
        Math.sin(a) * r,
      ),
      q,
      s: new Vector3(0.74, 0.44, 0.12),
    });
  }

  // Sort spatially by azimuth so morphs sweep cleanly around the ring.
  items.sort((a, b) => Math.atan2(a.p.z, a.p.x) - Math.atan2(b.p.z, b.p.x));
  items.forEach(({ p, q, s }, i) => {
    p.toArray(form.pos, i * 3);
    q.toArray(form.rot, i * 4);
    s.toArray(form.scale, i * 3);
  });
  return form;
}
export const orbitExtent = 5.15;

/**
 * About (`block`): a crisp architectural matrix of thick glass panes grouped
 * into four quadrants with clear negative-space channels.
 */
export function blockForm(count: number): GlassForm {
  const form = emptyForm(count);
  const cols = 6;
  const rows = 4;
  const layers = Math.ceil(count / (cols * rows));
  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / (cols * rows));
    const rem = i % (cols * rows);
    const row = Math.floor(rem / cols);
    const col = rem % cols;
    const x = (col - (cols - 1) / 2) * 1.24 + (col >= 3 ? 0.44 : -0.44);
    const y = (row - (rows - 1) / 2) * 1.06 + (row >= 2 ? 0.22 : -0.22);
    const z = (layer - (layers - 1) / 2) * 0.54;
    const q = new Quaternion().setFromEuler(
      new Euler(0.04, 0.08 * (col - 2.5), 0),
    );
    form.pos.set([x, y, z], i * 3);
    form.rot.set([q.x, q.y, q.z, q.w], i * 4);
    form.scale.set([0.92, 0.78, 0.16], i * 3);
  }
  return form;
}
export const blockExtent = { width: 8.4, height: 4.5 };

/**
 * Work (`spine`): a stacked central core with wide cantilevered glass louvres
 * spiraling upward. Turning with `workCard` lets a new face catch studio light.
 */
export function spineForm(count: number): GlassForm {
  const form = emptyForm(count);
  const up = new Vector3(0, 1, 0);
  const height = 8.6;
  const coreCount = Math.min(14, Math.floor(count * 0.18));
  const finCount = count - coreCount;
  const items: { p: Vector3; q: Quaternion; s: Vector3 }[] = [];

  for (let i = 0; i < coreCount; i++) {
    const u = (i + 0.5) / coreCount;
    const y = -height / 2 + u * height;
    const q = new Quaternion().setFromAxisAngle(up, i * 0.22);
    items.push({
      p: new Vector3(0, y, 0),
      q,
      s: new Vector3(0.38, (height / coreCount) * 0.82, 0.38),
    });
  }
  for (let i = 0; i < finCount; i++) {
    const u = (i + 0.5) / finCount;
    const y = -height / 2 + 0.25 + u * (height - 0.5);
    const angle = i * 0.62;
    const envelope = Math.pow(Math.sin(Math.PI * (0.12 + u * 0.78)), 0.7);
    const len = 0.85 + 1.35 * envelope;
    const d = 0.3 + len * 0.5;
    const q = new Quaternion()
      .setFromAxisAngle(up, -angle)
      .multiply(new Quaternion().setFromEuler(new Euler(0.16, 0, 0.12)));
    items.push({
      p: new Vector3(Math.cos(angle) * d, y, Math.sin(angle) * d),
      q,
      s: new Vector3(len, 0.13, 0.44),
    });
  }

  // Order bottom-to-top so transitions sweep smoothly up the spine.
  items.sort((a, b) => a.p.y - b.p.y);
  items.forEach(({ p, q, s }, i) => {
    p.toArray(form.pos, i * 3);
    q.toArray(form.rot, i * 4);
    s.toArray(form.scale, i * 3);
  });
  return form;
}
export const spineExtent = { width: 5.4, height: 9.0 };

/**
 * Capabilities (`cluster`): an ordered, airy three-dimensional constellation
 * of angled architectural glass panes designed for the light inversion section.
 */
export function clusterForm(count: number): GlassForm {
  const form = emptyForm(count);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const y = (u - 0.5) * 4.4;
    const ring = Math.sqrt(1 - Math.pow(u * 2 - 1, 2) * 0.45);
    const theta = i * goldenAngle;
    const r = 1.6 + ring * 2.6;
    const q = new Quaternion().setFromEuler(
      new Euler(0.25 * Math.sin(theta), -theta, 0.18 * Math.cos(theta * 2)),
    );
    form.pos.set([Math.cos(theta) * r, y, Math.sin(theta) * r * 0.7], i * 3);
    form.rot.set([q.x, q.y, q.z, q.w], i * 4);
    form.scale.set([0.96, 0.52, 0.12], i * 3);
  }
  return form;
}
export const clusterExtent = { width: 8.8, height: 5.2 };

/**
 * Contact (`hang`): suspended architectural glass chimes arranged across three
 * staggered depth tiers above the finale headline so individual panes breathe.
 */
export function hangForm(count: number): GlassForm {
  const form = emptyForm(count);
  const rows = 3;
  const cols = Math.ceil(count / rows);
  const items: { p: Vector3; q: Quaternion; s: Vector3 }[] = [];
  for (let i = 0; i < count; i++) {
    const row = i % rows;
    const col = Math.floor(i / rows);
    const u = cols > 1 ? col / (cols - 1) - 0.5 : 0;
    const x = u * 9.6 + (row - 1) * 0.22;
    const z = (row - 1) * 1.15 + Math.sin(u * Math.PI * 2 + row) * 0.35;
    const h = 0.72 + 0.42 * Math.cos(u * Math.PI * 0.85 + row * 0.8);
    const y = 0.65 - h * 0.5 + Math.sin(u * Math.PI * 2.2 + row * 1.1) * 0.28;
    const q = new Quaternion().setFromEuler(
      new Euler(
        0.05 * Math.sin(u * 4),
        u * 1.8 + row * 0.6,
        0.04 * Math.cos(u * 3),
      ),
    );
    items.push({
      p: new Vector3(x, y, z),
      q,
      s: new Vector3(0.26, h, 0.09),
    });
  }
  items.sort((a, b) => a.p.x - b.p.x);
  items.forEach(({ p, q, s }, i) => {
    p.toArray(form.pos, i * 3);
    q.toArray(form.rot, i * 4);
    s.toArray(form.scale, i * 3);
  });
  return form;
}
export const hangExtent = { width: 10.2, height: 2.8 };

/** Ordered withdrawal behind the camera when leaving active sculpture stations. */
export function scatterForm(
  count: number,
  reference: GlassForm,
  groupScale: number,
  cameraZ: number,
  inverse: Quaternion,
): GlassForm {
  const form = emptyForm(count);
  const k = 1 / Math.max(groupScale, 0.001);
  const v = new Vector3();
  const q = new Quaternion();
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const angle = u * Math.PI * 2;
    const radius = 5.5 + (i % 5) * 1.4;
    v.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * 0.6,
      cameraZ + 6 + u * 18,
    )
      .applyQuaternion(inverse)
      .multiplyScalar(k)
      .toArray(form.pos, i * 3);
    q.setFromEuler(new Euler(u * 2.0, angle, 0));
    form.rot.set([q.x, q.y, q.z, q.w], i * 4);
    form.scale.set(reference.scale.subarray(i * 3, i * 3 + 3), i * 3);
  }
  return form;
}
