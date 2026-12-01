import { BufferAttribute, BufferGeometry, MathUtils } from "three";

const profile = [
  [-1.1, 0.035, 0.15],
  [-1.02, 0.27, 0.32],
  [-0.89, 0.46, 0.44],
  [-0.66, 0.6, 0.56],
  [-0.38, 0.66, 0.62],
  [-0.08, 0.74, 0.63],
  [0.24, 0.74, 0.66],
  [0.56, 0.72, 0.7],
  [0.82, 0.76, 0.69],
  [1.07, 0.7, 0.61],
  [1.28, 0.55, 0.48],
  [1.43, 0.32, 0.3],
  [1.49, 0.015, 0.03],
] as const;

const bump = (
  x: number,
  y: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
) => Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));

export function createBustHead() {
  const bands = 64;
  const segments = 88;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= bands; row += 1) {
    const y = MathUtils.lerp(-1.1, 1.49, row / bands);
    const next = profile.findIndex((entry) => entry[0] >= y);
    const i = next < 0 ? profile.length - 2 : Math.max(0, next - 1);
    const [ya, xa, za] = profile[i];
    const [yb, xb, zb] = profile[i + 1];
    const t = (y - ya) / (yb - ya);
    const rx = MathUtils.lerp(xa, xb, t);
    const rz = MathUtils.lerp(za, zb, t);
    for (let segment = 0; segment <= segments; segment += 1) {
      const a = (segment / segments) * Math.PI * 2;
      const front = Math.cos(a);
      const x = rx * Math.sin(a);
      const ax = Math.abs(x);
      const features =
        0.26 * bump(x, y, 0, 0.26, 0.13, 0.43) +
        0.27 * bump(x, y, 0, 0.06, 0.2, 0.12) -
        0.2 * bump(ax, y, 0.31, 0.45, 0.19, 0.12) +
        0.135 * bump(ax, y, 0.33, 0.65, 0.26, 0.1) +
        0.13 * bump(ax, y, 0.49, 0.11, 0.24, 0.17) +
        0.105 * bump(x, y, 0, -0.39, 0.32, 0.12) -
        0.085 * bump(x, y, 0, -0.43, 0.3, 0.035) +
        0.09 * bump(x, y, 0, -0.78, 0.32, 0.18);
      const plane = Math.min(1, Math.max(0, (front - 0.22) * 1.5));
      vertices.push(x, y, rz * front + plane * features);
      if (row && segment) {
        const n = row * (segments + 1) + segment;
        indices.push(
          n - segments - 2,
          n - segments - 1,
          n - 1,
          n - 1,
          n - segments - 1,
          n,
        );
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(vertices), 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
