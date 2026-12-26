import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  many,
  mesh,
  tube,
  turned,
  v,
  type Metals,
  type Sculpture,
} from "./parts";

/** Heart beats in a second. The number on the glass says the same. */
const pace = 1.05;

const rounded = <T extends Path>(path: T, w: number, h: number, r: number) => {
  const [x, y] = [w / 2, h / 2];
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y);
  path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r);
  path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y);
  path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r);
  path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
};

/** A heart monitor with a glass tube, for tools that take the pulse of a repository. */
export function monitor(
  { midnight, black, azure, satin, white, rubber }: Metals,
  { font }: { font: string },
): Sculpture {
  const root = new Group();
  const letters = (
    wide: number,
    high: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = high;
    draw(canvas.getContext("2d")!);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  };

  // The housing: a front, and the long back that a glass tube needs.
  mesh(
    root,
    new RoundedBoxGeometry(1.72, 1.3, 0.34, 8, 0.1),
    midnight,
    0,
    0,
    0.3,
  );
  const back = new RoundedBoxGeometry(1.6, 1.18, 0.95, 8, 0.1);
  const place = back.getAttribute("position");
  for (let i = 0; i < place.count; i++) {
    const t = 0.5 - place.getZ(i) / 0.95;
    place.setXY(
      i,
      place.getX(i) * (1 - 0.34 * t),
      place.getY(i) * (1 - 0.3 * t),
    );
  }
  back.computeVertexNormals();
  mesh(root, back, midnight, 0, -0.02, -0.28);
  for (const side of [-1, 1])
    many(
      root,
      new RoundedBoxGeometry(0.02, 0.46, 0.035, 2, 0.009),
      black,
      7,
      (d, i) => {
        d.position.set(
          side * (0.765 - i * 0.0232 - 0.012),
          0.08,
          -0.02 - i * 0.075,
        );
        d.rotation.y = side * -0.28;
      },
    );
  // The frame around the glass.
  const frame = rounded(new Shape(), 1.22, 1.04, 0.13);
  frame.holes.push(rounded(new Path(), 1.0, 0.82, 0.13));
  mesh(
    root,
    new ExtrudeGeometry(frame, {
      depth: 0.05,
      bevelSize: 0.028,
      bevelThickness: 0.028,
      bevelSegments: 6,
      curveSegments: 16,
    }),
    black,
    -0.19,
    0.05,
    0.45,
  );

  const glass = new PlaneGeometry(1.06, 0.88, 40, 32);
  const bulge = glass.getAttribute("position");
  for (let i = 0; i < bulge.count; i++) {
    const [x, y] = [bulge.getX(i) / 0.53, bulge.getY(i) / 0.44];
    bulge.setZ(i, 0.075 * (1 - 0.5 * (x * x + y * y)));
  }
  glass.computeVertexNormals();
  const words = letters(1024, 832, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 1024, 832);
    c.fillStyle = "#fff";
    c.textAlign = "right";
    c.font = `600 168px ${font}`;
    c.fillText(String(Math.round(pace * 60)), 906, 236);
    c.font = `600 44px ${font}`;
    c.fillText("BPM", 904, 292);
    c.textAlign = "left";
    c.fillText("ECG", 118, 150);
  });
  const uniforms = {
    clock: { value: 0 },
    punch: { value: 0 },
    words: { value: words },
  };
  const tubeGlass = new MeshPhysicalMaterial({
    color: 0x04070c,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.3,
  });
  Object.assign(tubeGlass, {
    defines: { STANDARD: "", PHYSICAL: "", USE_UV: "" },
  });
  tubeGlass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        #define PACE ${pace.toFixed(3)}
        #define LOW .33
        #define HIGH .27
        uniform float clock, punch;
        uniform sampler2D words;
        float bump(float x, float at, float wide) { x = (x - at) / wide; return exp(-x * x); }
        // One heartbeat, as every monitor draws it.
        float pulse(float t) {
          t = fract(t);
          return .1 * bump(t, .16, .03) - .13 * bump(t, .262, .011) + bump(t, .29, .0135) - .27 * bump(t, .319, .013) + .21 * bump(t, .5, .05);
        }
        float breath(float t) { t = fract(t); return bump(t, .3, .13) + .4 * bump(t, .56, .11); }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        {
          vec2 p = vUv;
          const float sweep = 2.6;
          float head = fract(clock / sweep);
          float age = fract(head - p.x);
          float then = clock - age * sweep;
          // How near the beam came, to each of its two lines.
          float near1 = 1., near2 = 1.;
          vec2 a1, a2;
          for (int i = 0; i < 25; i++) {
            float dx = (float(i) - 12.) * .0019;
            float beats = (then + dx * sweep) * PACE;
            vec2 b1 = vec2(dx, LOW + HIGH * pulse(beats) - p.y);
            vec2 b2 = vec2(dx, .12 + .085 * breath(beats - .16) - p.y);
            if (i > 0) {
              vec2 s = b1 - a1;
              near1 = min(near1, length(a1 + s * clamp(dot(a1, -s) / dot(s, s), 0., 1.)));
              s = b2 - a2;
              near2 = min(near2, length(a2 + s * clamp(dot(a2, -s) / dot(s, s), 0., 1.)));
            }
            a1 = b1;
            a2 = b2;
          }
          // The light fades until the beam comes round again.
          float left = (.22 + .78 * exp(-age * 2.1)) * smoothstep(1., .93, age);
          float edge = smoothstep(.03, .07, p.x) * smoothstep(.97, .93, p.x);
          vec3 beam = vec3(.5, .74, 1.), mist = vec3(.12, .3, .95);
          vec3 glow = beam * (smoothstep(.0085, .003, near1) * 3.4 + exp(-near1 * 52.) * .75) * left * edge;
          glow += mist * (smoothstep(.007, .0025, near2) * 1.5 + exp(-near2 * 60.) * .28) * left * edge;
          vec2 tip = (p - vec2(head, LOW + HIGH * pulse(clock * PACE))) * vec2(1.2, 1.);
          glow += beam * exp(-dot(tip, tip) * 2600.) * 7. * edge;
          vec2 net = abs(fract(p * vec2(12., 10.) - .5) - .5) / fwidth(p * vec2(12., 10.));
          glow += vec3(.10, .16, .27) * (1. - smoothstep(.4, 1.5, min(net.x, net.y))) * .55;
          float now = exp(-pow((fract(clock * PACE) - .32) * 6., 2.));
          glow += beam * texture2D(words, p).r * (.75 + .9 * now);
          glow += vec3(.012, .02, .04) + beam * .012 * now;
          glow *= .86 + .14 * sin(p.y * 620.);
          vec2 c = p - .5;
          glow *= (1. - dot(c, c) * 1.1) * (1. + punch * .5);
          totalEmissiveRadiance += glow;
        }`,
      );
  };
  mesh(root, glass, tubeGlass, -0.19, 0.05, 0.476);

  // What you can turn and press.
  const knob = (y: number, size: number, material = azure) => {
    const group = new Group();
    group.position.set(0.63, y, 0.47);
    root.add(group);
    const turn = mesh(
      group,
      turned([
        [size, 0],
        [size, 0.02],
        [size * 0.86, 0.045],
        [size * 0.8, 0.12],
        [size * 0.7, 0.14],
        [0, 0.14],
      ]),
      material,
    );
    turn.rotation.x = Math.PI / 2;
    many(
      group,
      new CylinderGeometry(size * 0.05, size * 0.05, 0.085, 8),
      material,
      24,
      (d, i) => {
        const a = (i / 24) * Math.PI * 2;
        d.position.set(
          Math.cos(a) * size * 0.84,
          Math.sin(a) * size * 0.84,
          0.075,
        );
        d.rotation.x = Math.PI / 2;
      },
    );
    mesh(
      group,
      new RoundedBoxGeometry(size * 0.1, size * 0.5, 0.012, 2, 0.005),
      black,
      0,
      size * 0.4,
      0.142,
    );
    return group;
  };
  const dial = knob(0.35, 0.13);
  knob(0.06, 0.085, satin).rotation.z = -0.9;
  many(
    root,
    new RoundedBoxGeometry(0.095, 0.06, 0.05, 4, 0.014),
    white,
    4,
    (d, i) =>
      d.position.set(
        0.575 + (i % 2) * 0.115,
        -0.13 - Math.floor(i / 2) * 0.085,
        0.485,
      ),
  );
  const lamp = new MeshBasicMaterial({ color: 0x7fa6ff });
  mesh(
    root,
    new CylinderGeometry(0.036, 0.036, 0.02, 32),
    black,
    0.63,
    -0.325,
    0.475,
  ).rotation.x = Math.PI / 2;
  mesh(root, new SphereGeometry(0.024, 24, 16), lamp, 0.63, -0.325, 0.487);
  mesh(
    root,
    new PlaneGeometry(0.52, 0.065),
    new MeshBasicMaterial({
      map: letters(1024, 128, (c) => {
        c.fillStyle = "#e4e9ef";
        c.textBaseline = "middle";
        c.font = `700 100px ${font}`;
        c.fillText("repo-vitals", 0, 66);
      }),
      transparent: true,
      toneMapped: false,
    }),
    -0.53,
    -0.557,
    0.4715,
  );

  // Three leads, each to its own patch.
  const leads = [azure, white, satin];
  leads.forEach((material, i) => {
    const x = 0.02 + i * 0.13;
    const socket = mesh(
      root,
      new CylinderGeometry(0.036, 0.044, 0.07, 32),
      black,
      x,
      -0.557,
      0.49,
    );
    socket.rotation.x = Math.PI / 2;
    const end = v(0.42 + i * 0.27, -0.86 - (i % 2) * 0.07, 0.72 - i * 0.05);
    mesh(
      root,
      tube(
        [
          v(x, -0.557, 0.5),
          v(x, -0.58, 0.64),
          v(x + 0.05, -0.8 - i * 0.03, 0.72),
          v(x + 0.2 + i * 0.05, -0.93, 0.74),
          end.clone().add(v(-0.03, 0, 0.02)),
          end,
        ],
        0.017,
        90,
        14,
      ),
      material,
    );
    const patch = new Group();
    patch.position.copy(end);
    patch.rotation.set(1.25, 0, -0.2 + i * 0.2);
    root.add(patch);
    mesh(patch, new CylinderGeometry(0.105, 0.11, 0.018, 48), white);
    mesh(patch, new CylinderGeometry(0.05, 0.056, 0.03, 32), material, 0, 0.02);
    mesh(patch, new SphereGeometry(0.024, 24, 16), satin, 0, 0.042);
  });

  // The handle, and four feet.
  mesh(
    root,
    tube(
      [
        v(-0.46, 0.6, 0.18),
        v(-0.45, 0.76, 0.18),
        v(-0.36, 0.83, 0.18),
        v(0.36, 0.83, 0.18),
        v(0.45, 0.76, 0.18),
        v(0.46, 0.6, 0.18),
      ],
      0.04,
      90,
      20,
    ),
    rubber,
  );
  const collar: BufferGeometry = new TorusGeometry(0.047, 0.018, 12, 40);
  for (const x of [-0.46, 0.46])
    mesh(root, collar, satin, x, 0.655, 0.18).rotation.x = Math.PI / 2;
  for (const x of [-0.6, 0.6])
    mesh(
      root,
      new CylinderGeometry(0.07, 0.06, 0.07, 32),
      rubber,
      x,
      -0.67,
      0.32,
    );
  return {
    root,
    tick(time, _delta, _power, kick) {
      uniforms.clock.value = time;
      uniforms.punch.value = kick;
      const beat = Math.exp(-((((time * pace) % 1) - 0.32) ** 2) * 64);
      lamp.color.setRGB(0.05 + beat * 1.2, 0.1 + beat * 1.8, 0.3 + beat * 3);
      dial.rotation.z = Math.sin(time * 0.5) * 0.5;
    },
  };
}
