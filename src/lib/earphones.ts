import {
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  type IUniform,
} from "three";
import { site } from "@/content/site";
import { pixels } from "./shapes";

/** Pixels of the portrait, which is 1254 wide, to the units of its shape. */
const at = (x: number, y: number) => [(x - 627) / 627, (627 - y) / 627];
/** From each ear, past the jaw, to where the two wires meet on the chest. */
const sides = [
  [at(427, 628), at(424, 720), at(428, 850), at(478, 985), at(640, 1128)],
  [at(868, 626), at(872, 720), at(868, 850), at(812, 985), at(652, 1128)],
];
/** The meeting point, and the single cable below it. */
const cable = [at(646, 1150), at(652, 1290), at(640, 1480)];
const step = 0.004;

/** A smooth line through the points, as evenly spaced samples of x and y. */
function trace(points: number[][]) {
  const fine: number[][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      (k) => points[Math.max(0, Math.min(points.length - 1, i + k))],
    );
    for (let n = 0; n < 60; n++) {
      const t = n / 60;
      fine.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
        ),
      );
    }
  }
  const line = [fine[0]];
  let gone = 0;
  for (let i = 1; i < fine.length; i++) {
    const [x, y] = fine[i - 1];
    gone += Math.hypot(fine[i][0] - x, fine[i][1] - y);
    if (gone >= step) {
      line.push(fine[i]);
      gone -= step;
    }
  }
  return line;
}

const shader = /* glsl */ `
  attribute vec3 look; // size, light, how freely it hangs
  attribute float along, chance;
  uniform float uTime, uPixels, uWorn, uFace, uMix, uAlphaA, uAlphaB, uAbout, uClear, uCable;
  uniform vec2 uSide;
  uniform vec4 uBeats, uPoseA, uPoseB;
  varying vec3 vColor;
  varying float vAlpha;
  #include <headpose>

  void main() {
    vec3 own = position;
    // The wires swing a little.
    own.x += sin(uTime * 1.1 + own.y * 3.0) * 0.008 * look.z;
    float share = clamp(uSide.x + (uSide.y - uSide.x) * uMix, 0.0, 1.0);
    vec4 at = mix(uPoseA, uPoseB, uSide.x > 0.5 && uSide.y > 0.5 ? smoothstep(0.0, 1.0, uMix) : step(0.5, uSide.y));
    vec3 p = headpose(own, at);
    // With the face, they come apart into loose characters.
    float loose = 1.0 - smoothstep(0.55, 1.0, share);
    float angle = chance * 40.0 + uTime * 0.5;
    p += vec3(cos(angle), sin(angle * 1.3), 0.4) * loose * (0.08 + chance * 0.3);

    // Every drum hit runs up the wire as light, from the chest to the ears.
    vec4 far = vec4(along) - (1.15 - uBeats * 3.0);
    vec4 glow = exp(-far * far * 160.0) * step(uBeats, vec4(0.6));
    float pulse = min(1.0, glow.x + glow.y + glow.z + glow.w);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = max(1.5, look.x * at.z * (1.0 + pulse * 0.12) * uPixels / -view.z);
    float light = look.y < 0.0 ? 0.0 : min(1.0, look.y + pulse * 0.25);
    vColor = vec3(light) * vec3(1.0, 0.985, 0.96);
    vAlpha = (look.y < 0.0 ? 0.13 : 1.0)
      * mix(uAlphaA, uAlphaB, uMix) * (1.0 - loose)
      * smoothstep(-1.12, -0.82, position.y + (chance - 0.5) * 0.12)
      * (1.0 - uAbout * 0.75 * (1.0 - smoothstep(uClear - 0.3, uClear + 0.3, p.x)))
      * smoothstep(0.0, 0.03, uWorn)
      // Below the knot, the wire the visitor can pull takes over.
      * (1.0 - uCable * step(KNOT, along));
  }
`;

/** Smooth round dots, close enough to be one solid line. */
const fragmentShader = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float alpha = (1.0 - smoothstep(0.62, 1.0, length(gl_PointCoord - 0.5) * 2.0)) * vAlpha * uFade;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

/**
 * White wired earphones: the one thing on him that is not made of text. They thread up from
 * below the picture, along their own line, until each bud sits in its ear.
 */
export async function makeEarphones(
  uniforms: Record<string, IUniform>,
  headpose: string,
) {
  const depth = await pixels(site.portraitDepth, 300);
  /** Just in front of the skin, and never as far back as the empty backdrop. */
  const front = (x: number, y: number) => {
    const px = Math.round(((x + 1) / 2) * (depth.width - 1));
    const py = Math.round(((1 - y) / 2) * (depth.height - 1));
    const row = Math.min(depth.height - 1, Math.max(0, py));
    const value = depth.data[(row * depth.width + px) * 4] ?? 0;
    return Math.max(-0.2, (value / 255 - 0.55) * 0.75) + 0.03;
  };

  const lines = sides.map((side) => {
    const line = trace([...side, ...cable]);
    let z = front(line[0][0], line[0][1]);
    return line.map(([x, y]) => {
      // It lies over folds and edges instead of following them.
      z += (front(x, y) - z) * 0.08;
      return [x, y, z];
    });
  });
  const joint = trace(sides[0]).length;

  /** Each character: its wire, how far along it, and how far beside it. */
  const dots: {
    side: number;
    along: number;
    beside: number;
    size: number;
    light: number;
    free: number;
  }[] = [];
  const add = (
    side: number,
    along: number,
    beside: number,
    size: number,
    light: number,
  ) => {
    const way = Math.max(0, Math.min(1, along / joint));
    const free = along > joint ? 0.25 : Math.sin(way * Math.PI) ** 0.8;
    dots.push({ side, along, beside, size, light, free });
  };
  for (const side of [0, 1]) {
    const inward = side ? -1 : 1;
    // The bud, lit from above, and the stem below it.
    for (let y = -0.036; y <= 0.036; y += 0.0075)
      for (let x = -0.03; x <= 0.03; x += 0.0075) {
        const round = Math.hypot(x / 0.03, y / 0.036);
        if (round > 1) continue;
        const light = 0.98 - round * 0.2 - Math.max(0, y) * 6;
        add(side, y / step, x + inward * 0.004, 0.0205, light);
      }
    for (let y = 0.03; y < 0.12; y += 0.007)
      for (const x of [-0.0065, 0, 0.0065])
        add(side, y / step, x, 0.0155, x ? 0.74 : 0.95);
    const end = side ? joint : lines[0].length;
    for (let i = 28; i < end; i += 0.7) add(side, i, 0, 0.0125, 0.84);
  }
  // The small piece where the two wires become one.
  for (let y = -5; y < 8; y += 1.7)
    for (const x of [-0.009, 0, 0.009])
      add(0, joint + y, x * 0.6, 0.013, x ? 0.74 : 0.95);

  const count = dots.length;
  // A dark copy underneath keeps the white readable on lit skin.
  const position = new BufferAttribute(new Float32Array(count * 6), 3);
  const look = new Float32Array(count * 6);
  const along = new Float32Array(count * 2);
  const chance = new Float32Array(count * 2);
  dots.forEach((dot, i) => {
    const luck = Math.random();
    look.set([dot.size * 1.6, -1, dot.free], i * 3);
    look.set([dot.size, dot.light, dot.free], (count + i) * 3);
    along[i] = along[count + i] = Math.max(0, dot.along) * step;
    chance[i] = chance[count + i] = luck;
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("look", new BufferAttribute(look, 3));
  geometry.setAttribute("along", new BufferAttribute(along, 1));
  geometry.setAttribute("chance", new BufferAttribute(chance, 1));

  const thread = (worn: number) => {
    const array = position.array as Float32Array;
    dots.forEach(({ side, along, beside }, i) => {
      const line = lines[side];
      const last = line.length - 1;
      const place = along + (1 - worn) * (last + 12);
      const k = Math.max(0, Math.min(last, place));
      const lower = Math.min(last - 1, Math.floor(k));
      const [x0, y0, z0] = line[lower];
      const [x1, y1, z1] = line[lower + 1];
      const part = k - lower;
      const length = Math.hypot(x1 - x0, y1 - y0) || 1;
      const [dx, dy] = [(x1 - x0) / length, (y1 - y0) / length];
      // Before the ear and after the end, it goes on straight.
      const spare = (place - k) * step;
      const x = x0 + (x1 - x0) * part + dx * spare - dy * beside;
      const y = y0 + (y1 - y0) * part + dy * spare + dx * beside;
      const z = z0 + (z1 - z0) * part;
      array.set([x + 0.004, y - 0.007, z - 0.004], i * 3);
      array.set([x, y, z], (count + i) * 3);
    });
    position.needsUpdate = true;
  };

  const own = {
    uWorn: { value: 0 },
    uSide: uniforms.uSide,
    uCable: { value: 0 },
  };
  const points = new Points(
    geometry,
    new ShaderMaterial({
      uniforms: { ...uniforms, ...own },
      vertexShader: shader
        .replace("#include <headpose>", headpose)
        .replace("KNOT", ((joint + 8) * step).toFixed(4)),
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 1;
  points.visible = false;

  let going = 0;
  let threaded = -1;
  const [x, y, z] = lines[0][joint + 7];
  return {
    points,
    /** Where the loose wire begins, on the portrait. */
    knot: { x, y, z },
    /** Whether the loose wire is there. */
    cable: own.uCable,
    /** 1 once the buds are in. */
    threaded: () => going,
    /** Returns true in the frame in which the buds reach the ears. */
    frame(wear: boolean, delta: number, seen: boolean) {
      const before = going;
      // Nobody sees it happen elsewhere on the page, so there it is just done.
      going = seen
        ? Math.max(0, Math.min(1, going + (wear ? delta / 1.25 : -delta / 0.8)))
        : wear
          ? 1
          : 0;
      // Quick through the picture, careful at the ears.
      const worn = 1 - Math.pow(1 - going, 2.6);
      own.uWorn.value = worn;
      points.visible = seen && worn > 0;
      if (points.visible && worn !== threaded) thread((threaded = worn));
      return seen && wear && before < 1 && going === 1;
    },
    stop() {
      geometry.dispose();
      points.material.dispose();
    },
  };
}
