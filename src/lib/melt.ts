import { BufferAttribute, BufferGeometry } from "three";

/** Distance from a point to a surface. Negative is inside. */
export type Field = (x: number, y: number, z: number) => number;
type V = readonly [number, number, number];

/** A soft limb between two points, with its own thickness at each end. */
export const limb =
  (a: V, b: V, ra: number, rb = ra): Field =>
  (x, y, z) => {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const t = Math.min(
      1,
      Math.max(
        0,
        (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz),
      ),
    );
    return (
      Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t
    );
  };

/** An egg, turned in the plane of the screen. */
export const egg =
  (c: V, r: V, turn = 0): Field =>
  (x, y, z) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [px, py] = [x - c[0], y - c[1]];
    const u = (px * cos + py * sin) / r[0];
    const v = (py * cos - px * sin) / r[1];
    const w = (z - c[2]) / r[2];
    return (Math.hypot(u, v, w) - 1) * Math.min(...r);
  };

/** Joins parts as liquid would: they flow into each other. */
export const pour =
  (parts: Field[], flow: number): Field =>
  (x, y, z) => {
    let d = 1e3;
    for (const part of parts) {
      const e = part(x, y, z);
      const h = Math.max(flow - Math.abs(d - e), 0) / flow;
      d = Math.min(d, e) - h * h * flow * 0.25;
    }
    return d;
  };

/** Lets the page draw a frame when this has worked for a while. */
function breaks() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 5) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    since = performance.now();
  };
}

/** A smooth mesh of the surface inside a cube of the given half size (surface nets). */
export async function solidify(field: Field, half: number, cells: number) {
  const breathe = breaks();
  const n = cells + 1;
  const step = (half * 2) / cells;
  const at = (i: number) => i * step - half;
  const values = new Float32Array(n * n * n).fill(1);
  const block = 6;
  // Most of the cube is empty: look closely only where the surface can be.
  for (let k = 0; k < n; k += block)
    for (let j = 0; j < n; j += block) {
      await breathe();
      for (let i = 0; i < n; i += block) {
        const c = block / 2;
        const d = field(at(i + c), at(j + c), at(k + c));
        const near = Math.abs(d) < step * block * 1.3;
        for (let z = k; z < Math.min(n, k + block); z++)
          for (let y = j; y < Math.min(n, j + block); y++)
            for (let x = i; x < Math.min(n, i + block); x++)
              values[(z * n + y) * n + x] = near
                ? field(at(x), at(y), at(z))
                : d;
      }
    }
  const index = new Int32Array(n * n * n).fill(-1);
  const points: number[] = [];
  const normals: number[] = [];
  const faces: number[] = [];
  const corners = [0, 1, n, n + 1, n * n, n * n + 1, n * n + n, n * n + n + 1];
  const e = step * 0.5;
  for (let z = 0; z < cells; z++)
    for (let y = 0; y < cells; y++) {
      await breathe();
      for (let x = 0; x < cells; x++) {
        const o = (z * n + y) * n + x;
        let inside = 0;
        for (const c of corners) if (values[o + c] < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let [sx, sy, sz, count] = [0, 0, 0, 0];
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            if (a & bit) continue;
            const [va, vb] = [
              values[o + corners[a]],
              values[o + corners[a | bit]],
            ];
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            sx += (a & 1) + (bit === 1 ? t : 0);
            sy += ((a >> 1) & 1) + (bit === 2 ? t : 0);
            sz += ((a >> 2) & 1) + (bit === 4 ? t : 0);
            count++;
          }
        const p = [at(x + sx / count), at(y + sy / count), at(z + sz / count)];
        // Pull the point onto the surface, which removes the last steps of the grid.
        let [gx, gy, gz] = [0, 0, 0];
        for (let pass = 0; pass < 2; pass++) {
          gx = field(p[0] + e, p[1], p[2]) - field(p[0] - e, p[1], p[2]);
          gy = field(p[0], p[1] + e, p[2]) - field(p[0], p[1] - e, p[2]);
          gz = field(p[0], p[1], p[2] + e) - field(p[0], p[1], p[2] - e);
          const long = Math.hypot(gx, gy, gz) || 1;
          [gx, gy, gz] = [gx / long, gy / long, gz / long];
          const d = field(p[0], p[1], p[2]);
          p[0] -= gx * d;
          p[1] -= gy * d;
          p[2] -= gz * d;
        }
        index[o] = points.length / 3;
        points.push(...p);
        normals.push(gx, gy, gz);
      }
    }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    const [i, j, k, l] = [index[a], index[b], index[c], index[d]];
    if (i < 0 || j < 0 || k < 0 || l < 0) return;
    if (flip) faces.push(i, k, j, i, l, k);
    else faces.push(i, j, k, i, k, l);
  };
  const [dx, dy, dz] = [1, n, n * n];
  for (let z = 1; z < cells; z++)
    for (let y = 1; y < cells; y++)
      for (let x = 1; x < cells; x++) {
        const o = (z * n + y) * n + x;
        const v = values[o] < 0;
        if (v !== values[o + dx] < 0) quad(o - dy - dz, o - dz, o, o - dy, !v);
        if (v !== values[o + dy] < 0) quad(o - dx - dz, o - dx, o, o - dz, !v);
        if (v !== values[o + dz] < 0) quad(o - dx - dy, o - dy, o, o - dx, !v);
      }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(points), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(normals), 3),
  );
  geometry.setIndex(faces);
  return geometry;
}
