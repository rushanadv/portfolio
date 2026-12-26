import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Box3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { egg, limb, pour, solidify, type Field } from "./melt";

export interface Sculpture {
  root: Group;
  /** Its own life. `power` is 0 to 1. */
  tick?: (time: number, delta: number, power: number, kick: number) => void;
}

/** One foundry for all of them: chrome, a little satin and black, and one red part each. */
export function mixMetals() {
  const chrome = new MeshPhysicalMaterial({
    color: 0xf4f5f7,
    metalness: 1,
    roughness: 0.06,
    iridescence: 0.2,
    iridescenceIOR: 1.7,
    iridescenceThicknessRange: [180, 420],
  });
  const satin = new MeshPhysicalMaterial({
    color: 0xc9cace,
    metalness: 1,
    roughness: 0.32,
  });
  const black = new MeshPhysicalMaterial({
    color: 0x0b0b0d,
    metalness: 0.4,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const red = new MeshPhysicalMaterial({
    color: 0xd81206,
    envMapIntensity: 0.55,
    metalness: 0.1,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const glass = new MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 1,
    roughness: 0.02,
    transparent: true,
    depthWrite: false,
  });
  // Glass is seen where it turns away, and hardly at all where it faces us.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `diffuseColor.a = mix(0.07, 0.95, pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6));
      #include <opaque_fragment>`,
    );
  };
  const enamel = new MeshPhysicalMaterial({
    color: 0xe6e6e4,
    roughness: 0.42,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
  });
  const lamp = new MeshBasicMaterial({ color: 0xff2a14 });
  return { enamel, chrome, satin, black, red, glass, lamp };
}
type Metals = ReturnType<typeof mixMetals>;

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const mesh = (
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  x = 0,
  y = 0,
  z = 0,
) => {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
};
const lathe = (points: number[][], sides = 96) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    sides,
  );
/** A smooth profile through a few points, for turned parts. */
const turned = (points: number[][], sides = 96, steps = 90) =>
  new LatheGeometry(
    new CatmullRomCurve3(
      points.map(([x, y]) => v(x, y)),
      false,
      "catmullrom",
      0.35,
    )
      .getPoints(steps)
      .map(({ x, y }) => new Vector2(Math.max(0, x), y)),
    sides,
  );
const tube = (points: Vector3[], radius: number, steps = 64, sides = 16) =>
  new TubeGeometry(new CatmullRomCurve3(points), steps, radius, sides);
/** Many copies of one part. */
const many = (
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  count: number,
  place: (dummy: Object3D, i: number) => void,
) => {
  const copies = new InstancedMesh(geometry, material, count);
  const dummy = new Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    place(dummy, i);
    dummy.updateMatrix();
    copies.setMatrixAt(i, dummy.matrix);
  }
  parent.add(copies);
  return copies;
};

/** Scales of justice. The pans swing; the pivot is red. */
function scales({ chrome, satin, red }: Metals): Sculpture {
  const root = new Group();
  mesh(
    root,
    turned([
      [0, -1],
      [0.56, -1],
      [0.58, -0.95],
      [0.5, -0.9],
      [0.3, -0.86],
      [0.16, -0.78],
      [0.1, -0.6],
      [0.075, -0.3],
      [0.12, -0.2],
      [0.075, -0.1],
      [0.06, 0.3],
      [0.05, 0.62],
      [0.11, 0.7],
      [0.05, 0.78],
      [0, 0.8],
    ]),
    chrome,
  );
  mesh(
    root,
    new TorusGeometry(0.53, 0.025, 16, 96),
    satin,
    0,
    -0.93,
  ).rotation.x = Math.PI / 2;
  mesh(root, new SphereGeometry(0.105, 48, 32), red, 0, 0.72);
  mesh(
    root,
    turned(
      [
        [0, 0.8],
        [0.05, 0.84],
        [0.02, 0.92],
        [0, 1.02],
      ],
      32,
      20,
    ),
    chrome,
  );
  const beam = new Group();
  beam.position.y = 0.72;
  root.add(beam);
  mesh(
    beam,
    tube(
      [
        v(-0.98, 0),
        v(-0.7, 0.03),
        v(-0.35, 0.13),
        v(0, 0.02),
        v(0.35, 0.13),
        v(0.7, 0.03),
        v(0.98, 0),
      ],
      0.036,
      120,
    ),
    chrome,
  );
  const pans = [-1, 1].map((side) => {
    const pan = new Group();
    pan.position.set(side * 0.98, 0, 0);
    beam.add(pan);
    mesh(pan, new SphereGeometry(0.055, 32, 24), chrome);
    const link = new TorusGeometry(0.021, 0.0065, 8, 18);
    for (let c = 0; c < 3; c++) {
      const angle = (c / 3) * Math.PI * 2 + 0.5;
      const end = v(Math.cos(angle) * 0.4, -0.92, Math.sin(angle) * 0.4);
      many(pan, link, chrome, 32, (dummy, i) => {
        const k = (i + 0.5) / 32;
        dummy.position.copy(end).multiplyScalar(k);
        dummy.lookAt(end.clone().multiplyScalar(k + 0.2));
        dummy.rotateX(Math.PI / 2);
        dummy.rotateY(i % 2 ? Math.PI / 2 : 0);
        dummy.scale.set(1, 1.45, 1);
      });
    }
    mesh(
      pan,
      turned([
        [0, -1.09],
        [0.2, -1.06],
        [0.36, -0.98],
        [0.43, -0.9],
        [0.445, -0.9],
        [0.44, -0.92],
        [0.35, -1.0],
        [0.19, -1.085],
        [0, -1.115],
      ]),
      chrome,
    );
    return pan;
  });
  return {
    root,
    tick(time) {
      const lean = Math.sin(time * 0.7) * 0.085;
      beam.rotation.z = lean;
      for (const [i, pan] of pans.entries()) {
        pan.rotation.z = -lean + Math.sin(time * 1.3 + i * 2) * 0.03;
        pan.rotation.x = Math.sin(time * 1.1 + i) * 0.03;
      }
    },
  };
}

/** A snow globe with a small house, for a window onto the weather. */
function globe({ chrome, satin, red, glass, black }: Metals): Sculpture {
  const root = new Group();
  mesh(
    root,
    turned([
      [0, -1.02],
      [0.7, -1.02],
      [0.73, -0.96],
      [0.66, -0.9],
      [0.68, -0.82],
      [0.6, -0.72],
      [0.56, -0.6],
      [0.52, -0.52],
      [0, -0.52],
    ]),
    chrome,
  );
  mesh(
    root,
    new TorusGeometry(0.66, 0.02, 16, 96),
    black,
    0,
    -0.86,
  ).rotation.x = Math.PI / 2;
  const snow = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.75 });
  mesh(
    root,
    turned(
      [
        [0.6, -0.5],
        [0.64, -0.42],
        [0.4, -0.33],
        [0.15, -0.29],
        [0, -0.28],
      ],
      64,
      30,
    ),
    snow,
  );
  const tree = (x: number, z: number, tall: number) => {
    for (let i = 0; i < 4; i++)
      mesh(
        root,
        new ConeGeometry(tall * (0.36 - i * 0.07), tall * 0.42, 24),
        satin,
        x,
        -0.38 + tall * (0.25 + i * 0.23),
        z,
      );
  };
  tree(-0.38, 0.05, 0.72);
  tree(-0.12, -0.32, 0.9);
  tree(0.42, -0.18, 0.62);
  mesh(
    root,
    new RoundedBoxGeometry(0.34, 0.24, 0.28, 3, 0.012),
    satin,
    0.14,
    -0.2,
    0.2,
  );
  const roof = new Shape(
    [v(-0.24, 0), v(0, 0.2), v(0.24, 0)].map((p) => new Vector2(p.x, p.y)),
  );
  mesh(
    root,
    new ExtrudeGeometry(roof, {
      depth: 0.32,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    }),
    snow,
    0.14,
    -0.08,
    0.04,
  );
  // One window is lit: somebody is looking out.
  const lit = new MeshBasicMaterial({ color: 0xff3a1c });
  mesh(root, new PlaneGeometry(0.09, 0.09), lit, 0.08, -0.19, 0.345);
  mesh(root, new BoxGeometry(0.05, 0.14, 0.05), red, 0.26, 0.06, 0.16);
  const flakes = 260;
  const seeds = Array.from({ length: flakes }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
  ]);
  const dummy = new Object3D();
  const storm = new InstancedMesh(
    new SphereGeometry(0.0095, 8, 6),
    snow,
    flakes,
  );
  root.add(storm);
  mesh(root, new SphereGeometry(0.8, 96, 64), glass, 0, 0.12).renderOrder = 2;
  return {
    root,
    tick(time) {
      for (let i = 0; i < flakes; i++) {
        const [a, b, c] = seeds[i];
        const y = 1 - ((time * (0.05 + c * 0.06) + b) % 1) * 2;
        const wide = Math.sqrt(Math.max(0, 1 - y * y)) * 0.74 * Math.sqrt(a);
        const turn = c * 40 + time * 0.25 + y;
        dummy.position.set(
          Math.cos(turn) * wide,
          0.12 + y * 0.74,
          Math.sin(turn) * wide,
        );
        dummy.scale.setScalar(dummy.position.y < -0.34 ? 0 : 0.6 + a);
        dummy.updateMatrix();
        storm.setMatrixAt(i, dummy.matrix);
      }
      storm.instanceMatrix.needsUpdate = true;
    },
  };
}

function sword({ chrome, satin, red, black }: Metals): Sculpture {
  const root = new Group();
  // A blade with a ridge and a groove: a diamond section that runs to a point.
  const rows = 60;
  const section = [
    [-1, 0],
    [-0.3, 0.62],
    [-0.1, 0.34],
    [0.1, 0.34],
    [0.3, 0.62],
    [1, 0],
    [0.3, -0.62],
    [0.1, -0.34],
    [-0.1, -0.34],
    [-0.3, -0.62],
  ];
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const k = i / rows;
    const w =
      0.088 *
      (1 - k * 0.32) *
      Math.min(1, Math.sqrt(Math.max(0, (1 - k) / 0.13)));
    for (const [x, z] of section)
      points.push(x * w, -0.42 + k * 1.52, z * Math.min(w, 0.075) * 0.34);
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < section.length; j++) {
      const [a, b] = [
        i * section.length + j,
        i * section.length + ((j + 1) % section.length),
      ];
      faces.push(
        a,
        b,
        a + section.length,
        b,
        b + section.length,
        a + section.length,
      );
    }
  const blade = new BufferGeometry();
  blade.setIndex(faces);
  blade.setAttribute("position", new Float32BufferAttribute(points, 3));
  const flat = blade.toNonIndexed();
  flat.computeVertexNormals();
  mesh(root, flat, chrome).material.side = DoubleSide;
  mesh(
    root,
    tube(
      [
        v(-0.36, -0.36),
        v(-0.3, -0.42),
        v(-0.12, -0.45),
        v(0, -0.45),
        v(0.12, -0.45),
        v(0.3, -0.42),
        v(0.36, -0.36),
      ],
      0.032,
      80,
      20,
    ),
    chrome,
  );
  for (const x of [-0.365, 0.365])
    mesh(root, new SphereGeometry(0.05, 32, 24), chrome, x, -0.35);
  mesh(root, new CylinderGeometry(0.036, 0.042, 0.4, 32), black, 0, -0.68);
  many(
    root,
    new TorusGeometry(0.041, 0.0075, 10, 40),
    satin,
    17,
    (dummy, i) => {
      dummy.position.y = -0.5 - i * 0.0225;
      dummy.rotation.set(Math.PI / 2, 0.16, 0);
    },
  );
  mesh(
    root,
    turned(
      [
        [0, -0.86],
        [0.05, -0.87],
        [0.085, -0.93],
        [0.085, -0.97],
        [0.05, -1.03],
        [0, -1.04],
      ],
      48,
      40,
    ),
    chrome,
  );
  mesh(root, new SphereGeometry(0.045, 32, 24), red, 0, -0.95, 0.06);
  return { root };
}

/** Sheets that fan around a spine, each a little further on. */
function papers({ chrome, enamel, red, black }: Metals): Sculpture {
  const root = new Group();
  const sheet = (wide: number, high: number) => {
    const geometry = new RoundedBoxGeometry(wide, 0.012, high, 2, 0.006);
    const p = geometry.getAttribute("position");
    return { geometry, p };
  };
  const count = 26;
  const sheets: Group[] = [];
  for (let i = 0; i < count; i++) {
    const leaf = new Group();
    leaf.position.y = -0.98 + (i / (count - 1)) * 1.96;
    root.add(leaf);
    sheets.push(leaf);
    const { geometry } = sheet(1.12, 0.8);
    mesh(leaf, geometry, i === 17 ? red : i % 3 ? enamel : chrome, 0.3, 0, 0);
    // Lines of writing stand up from every page.
    many(leaf, new BoxGeometry(1, 0.006, 0.014), black, 9, (dummy, k) => {
      const long = k % 4 === 3 ? 0.45 : 0.84 - ((k * 7 + i * 3) % 5) * 0.05;
      dummy.position.set(-0.14 + long / 2, 0.009, -0.3 + k * 0.075);
      dummy.scale.x = long;
    });
  }
  mesh(root, new CylinderGeometry(0.035, 0.035, 2.24, 32), black);
  return {
    root,
    tick(time) {
      sheets.forEach((leaf, i) => {
        leaf.rotation.y =
          i * 0.235 + time * 0.12 + Math.sin(time * 0.6 + i * 0.3) * 0.12;
      });
    },
  };
}

/** An open hand that has just been poured. */
async function hand({ chrome, red }: Metals): Promise<Sculpture> {
  const root = new Group();
  const parts: Field[] = [
    limb([0.02, -1.05, 0], [0.0, -0.5, 0], 0.2, 0.2),
    limb([-0.17, -0.42, 0.02], [-0.22, 0.02, 0.01], 0.155, 0.135),
    limb([0.02, -0.44, 0.02], [-0.03, 0.05, 0.02], 0.155, 0.135),
    limb([0.17, -0.42, 0.02], [0.17, 0.0, 0.01], 0.15, 0.125),
    limb([0.22, -0.36, 0], [0.33, -0.08, 0], 0.125, 0.105),
  ];
  const finger = (
    x: number,
    y: number,
    lean: number,
    long: number,
    thick: number,
    curl: number,
  ) => {
    let [a, b, c, turn] = [x, y, 0.01, 0];
    for (const [share, r0, r1] of [
      [0.44, 1, 0.92],
      [0.32, 0.92, 0.86],
      [0.24, 0.87, 0.74],
    ]) {
      const step = long * share;
      const to = [
        a + Math.sin(lean) * step * Math.cos(turn),
        b + Math.cos(lean) * step * Math.cos(turn),
        c + Math.sin(turn) * step,
      ] as const;
      parts.push(limb([a, b, c], to, thick * r0, thick * r1));
      [a, b, c] = to;
      turn += curl;
    }
  };
  finger(-0.25, 0.08, -0.2, 0.62, 0.086, 0.12);
  finger(-0.06, 0.13, -0.05, 0.74, 0.09, 0.08);
  finger(0.14, 0.09, 0.1, 0.68, 0.085, 0.1);
  finger(0.33, -0.03, 0.27, 0.5, 0.072, 0.16);
  parts.push(
    limb([-0.16, -0.46, 0.06], [-0.43, -0.2, 0.12], 0.13, 0.108),
    limb([-0.43, -0.2, 0.12], [-0.62, 0.06, 0.15], 0.1, 0.09),
    limb([-0.62, 0.06, 0.15], [-0.7, 0.24, 0.15], 0.09, 0.072),
  );
  mesh(root, await solidify(pour(parts, 0.09), 1.3, 132), chrome);
  mesh(
    root,
    new TorusGeometry(0.225, 0.045, 24, 96),
    red,
    0.015,
    -0.84,
  ).rotation.x = Math.PI / 2;
  return {
    root,
    tick(time) {
      root.children[0].rotation.z = Math.sin(time * 1.5) * 0.045;
    },
  };
}

/** A planet of topics: everything on it is linked, and it turns. */
function planet({ chrome, satin, red, black }: Metals): Sculpture {
  const root = new Group();
  mesh(root, new SphereGeometry(0.56, 128, 96), chrome);
  const rings = new Group();
  rings.rotation.set(0.32, 0, 0.3);
  root.add(rings);
  for (const [r, w, material] of [
    [0.8, 0.05, satin],
    [0.92, 0.045, chrome],
    [1.03, 0.03, black],
    [1.12, 0.022, chrome],
  ] as const) {
    const ring = mesh(rings, new TorusGeometry(r, w, 20, 160), material);
    ring.rotation.x = Math.PI / 2;
    ring.scale.z = 0.12;
  }
  const map = new Group();
  root.add(map);
  const nodes = Array.from({ length: 15 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 15) * 2;
    const a = i * 2.4;
    const s = Math.sqrt(1 - y * y);
    return v(Math.cos(a) * s, y, Math.sin(a) * s).multiplyScalar(0.72);
  });
  nodes.forEach((p, i) =>
    mesh(
      map,
      new SphereGeometry(i % 5 ? 0.028 : 0.046, 24, 16),
      i === 5 ? red : chrome,
      p.x,
      p.y,
      p.z,
    ),
  );
  nodes.forEach((p, i) => {
    const near = [...nodes]
      .sort((a, b) => a.distanceTo(p) - b.distanceTo(p))
      .slice(1, 3);
    for (const q of near) {
      if (nodes.indexOf(q) < i) continue;
      const mid = p.clone().add(q).setLength(0.75);
      mesh(map, tube([p, mid, q], 0.006, 16, 6), satin);
    }
  });
  return {
    root,
    tick(time) {
      map.rotation.y = time * 0.22;
      rings.rotation.y = time * 0.08;
    },
  };
}

/** Three ears of wheat. */
function wheat({ chrome, satin, red }: Metals): Sculpture {
  const root = new Group();
  const kernel = new SphereGeometry(1, 24, 18);
  {
    const p = kernel.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const thin = 1 - Math.max(0, y) ** 2 * 0.72;
      p.setXYZ(i, p.getX(i) * thin, y, p.getZ(i) * thin);
    }
    kernel.computeVertexNormals();
  }
  const awn = new CylinderGeometry(0.0012, 0.0048, 1, 6);
  awn.translate(0, 0.5, 0);
  const ears = [
    { bend: -0.52, tall: 0.94, z: -0.08 },
    { bend: 0.06, tall: 1.12, z: 0.06 },
    { bend: 0.6, tall: 0.9, z: 0 },
  ].map(({ bend, tall, z }, e) => {
    const ear = new Group();
    ear.position.y = -1.05;
    root.add(ear);
    const line = new CatmullRomCurve3([
      v(bend * 0.05, 0, z),
      v(bend * 0.16, tall * 0.6, z),
      v(bend * 0.55, tall * 1.25, z * 1.5),
      v(bend * 1.25, tall * 1.82, z * 2),
    ]);
    mesh(ear, new TubeGeometry(line, 80, 0.013, 12), satin);
    const count = 44;
    const up = new Vector3();
    const side = new Vector3();
    const grain = (dummy: Object3D, i: number, awns: boolean) => {
      const k = 0.52 + (i / count) * 0.47;
      const angle = (i % 4) * (Math.PI / 2) + (i % 8 > 3 ? 0.35 : 0);
      line.getTangent(k, up);
      side
        .set(Math.cos(angle), 0, Math.sin(angle))
        .addScaledVector(up, -side.dot(up))
        .normalize();
      const size =
        Math.sin(
          Math.min(1, ((i + 5) / count) * 1.05) * Math.PI * 0.86 + 0.25,
        ) *
          0.5 +
        0.55;
      dummy.position.copy(line.getPoint(k)).addScaledVector(side, 0.04 * size);
      const way = up
        .clone()
        .addScaledVector(side, awns ? 0.34 : 0.5)
        .normalize();
      dummy.quaternion.setFromUnitVectors(v(0, 1), way);
      if (awns) dummy.scale.set(1, 0.42 * size, 1);
      else dummy.scale.set(0.036 * size, 0.083 * size, 0.031 * size);
    };
    many(ear, kernel, e === 1 ? red : chrome, count, (d, i) =>
      grain(d, i, false),
    );
    many(ear, awn, chrome, count, (d, i) => grain(d, i, true));
    return ear;
  });
  for (const [x, turn, y] of [
    [-0.2, 0.9, 0.35],
    [0.24, -0.8, 0.2],
  ]) {
    const line = new CatmullRomCurve3([
      v(0, -1.05 + y),
      v(x * 0.7, -0.62 + y),
      v(x * 1.9, -0.42 + y, 0.1),
      v(x * 3.3, -0.86 + y, 0.2),
    ]);
    // A blade that is widest near its foot, folded along the middle.
    const rows = 60;
    const points: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const k = i / rows;
      const p = line.getPoint(k);
      const w = 0.075 * Math.sin(Math.PI * k ** 0.55) + 0.003;
      const t = line.getTangent(k);
      points.push(p.x - t.y * w * 0.4, p.y + t.x * w * 0.4, p.z - w);
      points.push(p.x + t.y * w * 0.25, p.y - t.x * w * 0.25, p.z);
      points.push(p.x - t.y * w * 0.4, p.y + t.x * w * 0.4, p.z + w);
      if (i < rows)
        for (const c of [0, 1]) {
          const a = i * 3 + c;
          faces.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
    }
    const blade = new BufferGeometry();
    blade.setAttribute("position", new Float32BufferAttribute(points, 3));
    blade.setIndex(faces);
    blade.computeVertexNormals();
    const steel = satin.clone();
    steel.side = DoubleSide;
    mesh(root, blade, steel).rotation.y = turn * 0.5;
  }
  return {
    root,
    tick(time) {
      ears.forEach(
        (ear, i) => (ear.rotation.z = Math.sin(time * 0.8 + i * 0.9) * 0.035),
      );
    },
  };
}

/** A die with twenty sides. The number that matters is red. */
function die({ chrome, black }: Metals): Sculpture {
  const root = new Group();
  const solid = new IcosahedronGeometry(1, 0);
  const p = solid.getAttribute("position");
  const [a, b, c, centre, normal] = Array.from(
    { length: 5 },
    () => new Vector3(),
  );
  mesh(root, new IcosahedronGeometry(0.965, 0), black);
  for (let f = 0; f < 20; f++) {
    a.fromBufferAttribute(p, f * 3);
    b.fromBufferAttribute(p, f * 3 + 1);
    c.fromBufferAttribute(p, f * 3 + 2);
    centre.copy(a).add(b).add(c).divideScalar(3);
    normal.copy(centre).normalize();
    const up = a.clone().sub(centre).normalize();
    const face = new Object3D();
    face.position.copy(centre);
    face.up.copy(up);
    face.lookAt(centre.clone().add(normal));
    root.add(face);
    const r = a.distanceTo(centre) * 0.9;
    const shape = new Shape();
    for (let i = 0; i < 3; i++) {
      const t = Math.PI / 2 + (i / 3) * Math.PI * 2;
      if (i) shape.lineTo(Math.cos(t) * r, Math.sin(t) * r);
      else shape.moveTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    mesh(
      face,
      new ExtrudeGeometry(shape, {
        depth: 0.02,
        bevelSize: 0.022,
        bevelThickness: 0.022,
        bevelSegments: 5,
      }),
      chrome,
      0,
      0,
      -0.03,
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const pen = canvas.getContext("2d")!;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "800 168px Arial, sans-serif";
    pen.fillStyle = "#fff";
    const number = [
      20, 8, 14, 2, 12, 5, 17, 10, 3, 19, 7, 15, 1, 11, 4, 18, 9, 6, 16, 13,
    ][f];
    pen.fillText(
      String(number) + (number === 6 || number === 9 ? "." : ""),
      128,
      138,
    );
    const mark = new MeshBasicMaterial({
      color: number === 20 ? 0xff2a14 : 0x9a9a9e,
    });
    mark.alphaMap = new CanvasTexture(canvas);
    mark.transparent = true;
    mark.polygonOffset = true;
    mark.polygonOffsetFactor = -2;
    mesh(face, new PlaneGeometry(0.58, 0.58), mark, 0, -0.02, 0.0135);
    if (number === 20) {
      root.userData.front = normal.clone();
      root.userData.up = up.clone();
    }
  }
  // The twenty looks at the visitor, the right way up.
  const aim = new Object3D();
  aim.up.copy(root.userData.up);
  aim.lookAt(root.userData.front);
  root.quaternion.copy(aim.quaternion).invert();
  const holder = new Group();
  holder.add(root);
  return { root: holder };
}

/** A heart, with a red valve. It beats twice, as they do. */
async function heart({ chrome, red }: Metals): Promise<Sculpture> {
  const root = new Group();
  const body: Field[] = [
    egg([0.06, -0.28, 0], [0.46, 0.68, 0.42], 0.42),
    egg([-0.2, -0.1, 0.08], [0.4, 0.5, 0.38], 0.2),
    egg([-0.34, 0.3, 0.02], [0.27, 0.26, 0.28]),
    egg([0.32, 0.26, -0.08], [0.24, 0.22, 0.26]),
    // The great vessels.
    limb([0.0, 0.2, 0.02], [-0.03, 0.62, 0.0], 0.17, 0.15),
    limb([-0.03, 0.62, 0], [0.1, 0.84, -0.04], 0.15, 0.145),
    limb([0.1, 0.84, -0.04], [0.32, 0.78, -0.1], 0.145, 0.135),
    limb([0.32, 0.78, -0.1], [0.4, 0.5, -0.18], 0.135, 0.125),
    limb([0.0, 0.8, -0.02], [-0.04, 1.08, 0.0], 0.062, 0.058),
    limb([0.13, 0.86, -0.04], [0.13, 1.14, -0.02], 0.058, 0.054),
    limb([0.27, 0.82, -0.08], [0.32, 1.08, -0.06], 0.06, 0.056),
    limb([0.14, 0.2, 0.24], [0.2, 0.52, 0.1], 0.14, 0.115),
    limb([0.2, 0.52, 0.1], [0.5, 0.56, 0.02], 0.11, 0.09),
    limb([-0.42, 0.3, -0.02], [-0.38, 0.92, -0.02], 0.115, 0.105),
    limb([0.42, 0.3, -0.1], [0.68, 0.36, -0.1], 0.08, 0.07),
  ];
  const veins: Field[] = [
    [
      [-0.1, 0.2, 0.4],
      [-0.06, -0.05, 0.47],
      [0.05, -0.35, 0.46],
      [0.18, -0.65, 0.33],
    ],
    [
      [-0.06, -0.05, 0.47],
      [-0.26, -0.22, 0.42],
      [-0.34, -0.42, 0.24],
    ],
    [
      [0.0, -0.2, 0.47],
      [0.22, -0.28, 0.4],
      [0.36, -0.42, 0.22],
    ],
  ].flatMap((line) =>
    line
      .slice(1)
      .map((to, i) =>
        limb(
          line[i] as never,
          to as never,
          0.03 - i * 0.004,
          0.026 - i * 0.004,
        ),
      ),
  );
  const whole = pour([...body, pour(veins, 0.03)], 0.1);
  const muscle = mesh(root, await solidify(whole, 1.3, 132), chrome);
  mesh(
    root,
    new TorusGeometry(0.17, 0.035, 20, 64),
    red,
    -0.02,
    0.5,
    0.01,
  ).rotation.set(Math.PI / 2, 0.06, 0);
  return {
    root,
    tick(time) {
      const t = (time * 1.05) % 1;
      const beat =
        Math.exp(-(((t - 0.1) * 14) ** 2)) +
        Math.exp(-(((t - 0.32) * 14) ** 2)) * 0.6;
      muscle.scale.set(1 + beat * 0.035, 1 + beat * 0.018, 1 + beat * 0.05);
    },
  };
}

function rocket({ chrome, satin, red, black, lamp }: Metals): Sculpture {
  const root = new Group();
  mesh(
    root,
    turned([
      [0.17, -0.62],
      [0.25, -0.5],
      [0.3, -0.1],
      [0.28, 0.35],
      [0.16, 0.8],
      [0.04, 1.02],
      [0, 1.06],
    ]),
    chrome,
  );
  mesh(
    root,
    turned(
      [
        [0.198, 0.7],
        [0.166, 0.8],
        [0.045, 1.03],
        [0, 1.09],
      ].map(([x, y]) => [x * 1.02, y]),
      64,
      40,
    ),
    red,
  );
  mesh(
    root,
    lathe([
      [0.14, -0.62],
      [0.2, -0.8],
      [0.18, -0.8],
      [0.1, -0.62],
    ]),
    black,
  );
  const window = mesh(
    root,
    new TorusGeometry(0.1, 0.026, 20, 64),
    satin,
    0,
    0.32,
    0.262,
  );
  window.rotation.x = -0.06;
  mesh(root, new SphereGeometry(0.096, 40, 24), black, 0, 0.32, 0.225).scale.z =
    0.5;
  const fin = new Shape();
  fin.moveTo(0.2, -0.1);
  fin.bezierCurveTo(0.42, -0.22, 0.56, -0.5, 0.54, -0.92);
  fin.bezierCurveTo(0.44, -0.72, 0.32, -0.62, 0.18, -0.58);
  const blade = new ExtrudeGeometry(fin, {
    depth: 0.03,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 4,
    curveSegments: 32,
  });
  blade.translate(0, 0, -0.015);
  for (let i = 0; i < 3; i++)
    mesh(root, blade, chrome).rotation.y = (i / 3) * Math.PI * 2 + 0.52;
  const fire = mesh(
    root,
    new ConeGeometry(0.13, 0.5, 40, 1, true),
    lamp,
    0,
    -1.02,
  );
  fire.rotation.x = Math.PI;
  return {
    root,
    tick: (time) =>
      fire.scale.set(
        1,
        0.75 + Math.sin(time * 41) * 0.12 + Math.sin(time * 67) * 0.1,
        1,
      ),
  };
}

function plane({ black, satin, red }: Metals): Sculpture {
  const root = new Group();
  const fold = (points: number[][], material: Material) => {
    const geometry = new BufferGeometry().setFromPoints(
      points.map(([x, y, z]) => v(x, y, z)),
    );
    geometry.computeVertexNormals();
    const paper = material.clone();
    paper.side = DoubleSide;
    return mesh(root, geometry, paper);
  };
  const nose = [0, 0, 1.15];
  for (const s of [-1, 1]) {
    fold([nose, [s * 0.95, 0.16, -0.85], [s * 0.09, 0.02, -0.85]], black);
    fold(
      [nose, [s * 0.09, 0.02, -0.85], [0, -0.4, -0.72]],
      s > 0 ? red : satin,
    );
  }
  return { root };
}

function clock({ chrome, satin, red, black }: Metals): Sculpture {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const drum = mesh(
    body,
    turned([
      [0, -0.2],
      [0.56, -0.2],
      [0.64, -0.14],
      [0.66, 0],
      [0.64, 0.16],
      [0.58, 0.2],
      [0.55, 0.15],
    ]),
    chrome,
  );
  drum.rotation.x = Math.PI / 2;
  mesh(
    body,
    new CylinderGeometry(0.57, 0.57, 0.02, 96),
    black,
    0,
    0,
    0.12,
  ).rotation.x = Math.PI / 2;
  many(
    body,
    new RoundedBoxGeometry(0.024, 0.09, 0.02, 2, 0.006),
    chrome,
    12,
    (d, i) => {
      const a = (i / 12) * Math.PI * 2;
      d.position.set(Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.14);
      d.rotation.z = -a;
      d.scale.setScalar(i % 3 ? 0.75 : 1.25);
    },
  );
  const hand = (long: number, wide: number, material: Material, z: number) => {
    const g = new RoundedBoxGeometry(wide, long, 0.018, 2, 0.006);
    g.translate(0, long * 0.42, 0);
    return mesh(body, g, material, 0, 0, z);
  };
  // Five minutes to midnight.
  hand(0.32, 0.045, satin, 0.16).rotation.z = 0.05;
  hand(0.46, 0.032, satin, 0.18).rotation.z = 0.52;
  const second = hand(0.52, 0.014, red, 0.2);
  mesh(body, new SphereGeometry(0.035, 24, 16), red, 0, 0, 0.2);
  for (const s of [-1, 1]) {
    const bell = mesh(
      body,
      turned(
        [
          [0.29, 0],
          [0.28, 0.07],
          [0.2, 0.17],
          [0.05, 0.22],
          [0, 0.22],
        ],
        64,
        40,
      ),
      chrome,
      s * 0.4,
      0.62,
    );
    bell.rotation.z = -s * 0.55;
    bell.material.side = DoubleSide;
    const foot = mesh(
      root,
      turned(
        [
          [0, 0],
          [0.05, 0.02],
          [0.035, 0.12],
          [0.03, 0.32],
        ],
        32,
        20,
      ),
      chrome,
      s * 0.48,
      -0.86,
    );
    foot.rotation.z = s * 0.5;
  }
  const hammer = mesh(
    body,
    new CylinderGeometry(0.014, 0.014, 0.3, 16),
    satin,
    0,
    0.78,
  );
  mesh(hammer, new SphereGeometry(0.05, 24, 16), red, 0, 0.15);
  mesh(body, new TorusGeometry(0.16, 0.022, 16, 48, Math.PI), chrome, 0, 0.92);
  return {
    root,
    tick(time) {
      const ringing = time % 4 < 0.8 ? 1 : 0;
      hammer.rotation.z = Math.sin(time * 70) * 0.35 * ringing;
      body.rotation.z = Math.sin(time * 66) * 0.02 * ringing;
      second.rotation.z = -Math.floor(time) * (Math.PI / 30);
    },
  };
}

/** The car of axlr8 itself, from the game's own code. */
async function car({
  chrome,
  satin,
  black,
  red,
  lamp,
}: Metals): Promise<Sculpture> {
  const data = await fetch("/model/axlr8-car.bin").then((r) => {
    if (!r.ok) throw new Error("No car");
    // Packed by hand: servers only squeeze files they know.
    const plain = r.body!.pipeThrough(new DecompressionStream("gzip"));
    return new Response(plain).arrayBuffer();
  });
  const root = new Group();
  const parts = [chrome, black, satin, red, lamp];
  const head = new Uint32Array(data, 0, 1 + parts.length * 2);
  let at = head.byteLength;
  parts.forEach((material, i) => {
    const [points, corners] = [head[1 + i * 2], head[2 + i * 2]];
    if (!points) return;
    const geometry = new BufferGeometry();
    const place = new Int16Array(data, at, points * 3);
    at += Math.ceil(place.byteLength / 4) * 4;
    const turn = new Int8Array(data, at, points * 3);
    at += Math.ceil(turn.byteLength / 4) * 4;
    const index = new Uint16Array(data, at, corners);
    at += Math.ceil(index.byteLength / 4) * 4;
    geometry.setAttribute(
      "position",
      new BufferAttribute(
        Float32Array.from(place, (n) => ((n / 32767) * head[0]) / 1000),
        3,
      ),
    );
    geometry.setAttribute("normal", new BufferAttribute(turn, 3, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    mesh(root, geometry, material);
  });
  return { root };
}

/** The line follower, on the ring of tape it follows. */
function follower({ chrome, satin, red, black, lamp }: Metals): Sculpture {
  const root = new Group();
  const track = new Group();
  root.add(track);
  const tape = mesh(
    track,
    new TorusGeometry(2.6, 0.13, 4, 200),
    black,
    0,
    -0.33,
    0,
  );
  tape.rotation.x = Math.PI / 2;
  tape.scale.z = 0.02;
  many(track, new BoxGeometry(0.44, 0.012, 0.045), black, 40, (d, i) => {
    const a = (i / 40) * Math.PI * 2;
    d.position.set(Math.cos(a) * 2.6, -0.335, Math.sin(a) * 2.6);
    d.rotation.y = -a;
  });
  track.position.z = -2.6;
  const car = new Group();
  root.add(car);
  mesh(
    car,
    new RoundedBoxGeometry(0.98, 0.05, 0.62, 4, 0.02),
    chrome,
    0,
    -0.06,
  );
  mesh(
    car,
    new RoundedBoxGeometry(0.66, 0.035, 0.46, 4, 0.015),
    black,
    -0.1,
    0.14,
  );
  for (const [x, z] of [
    [-0.38, 0.18],
    [-0.38, -0.18],
    [0.18, 0.18],
    [0.18, -0.18],
  ])
    mesh(car, new CylinderGeometry(0.018, 0.018, 0.2, 16), satin, x, 0.04, z);
  mesh(car, new RoundedBoxGeometry(0.34, 0.1, 0.22, 4, 0.02), red, -0.22, 0.21);
  mesh(
    car,
    new RoundedBoxGeometry(0.2, 0.05, 0.2, 3, 0.012),
    satin,
    0.12,
    0.185,
  );
  many(car, new BoxGeometry(0.012, 0.05, 0.012), chrome, 18, (d, i) =>
    d.position.set(0.02 + (i % 9) * 0.025, 0.2, i < 9 ? -0.13 : 0.13),
  );
  // The bar of eyes in front.
  for (const z of [-0.2, 0.2])
    mesh(
      car,
      new RoundedBoxGeometry(0.3, 0.035, 0.06, 3, 0.01),
      chrome,
      0.6,
      -0.08,
      z,
    );
  mesh(
    car,
    new RoundedBoxGeometry(0.1, 0.09, 0.98, 4, 0.02),
    chrome,
    0.76,
    -0.12,
  );
  const eyes = Array.from({ length: 8 }, (_, i) =>
    mesh(
      car,
      new SphereGeometry(0.03, 20, 14),
      lamp.clone(),
      0.815,
      -0.12,
      -0.4 + i * 0.114,
    ),
  );
  const wheels = [-1, 1].map((s) => {
    const wheel = new Group();
    wheel.position.set(-0.22, -0.1, s * 0.4);
    car.add(wheel);
    mesh(wheel, new TorusGeometry(0.185, 0.05, 20, 64), black).scale.z = 1.4;
    mesh(wheel, new CylinderGeometry(0.15, 0.15, 0.07, 48), chrome).rotation.x =
      Math.PI / 2;
    many(
      wheel,
      new CylinderGeometry(0.034, 0.034, 0.09, 24),
      black,
      5,
      (d, i) => {
        const a = (i / 5) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
        d.rotation.x = Math.PI / 2;
      },
    );
    return wheel;
  });
  mesh(car, new SphereGeometry(0.07, 32, 20), chrome, 0.46, -0.25);
  return {
    root,
    tick(time, delta, power) {
      track.rotation.y += delta * 0.22 * power;
      // It drifts, sees that, and corrects itself.
      const drift = Math.sin(time * 1.7) * 0.6 + Math.sin(time * 2.9) * 0.4;
      car.position.z = drift * 0.05;
      car.rotation.y = -Math.cos(time * 1.7) * 0.05;
      for (const wheel of wheels) wheel.rotation.z -= delta * 3 * power;
      eyes.forEach((eye, i) => {
        const on = Math.exp(-(((i - 3.5) * 0.114 + car.position.z) ** 2) * 160);
        (eye.material as MeshBasicMaterial).color.setRGB(
          0.12 + on * 1.4,
          0.02 + on * 0.1,
          0.02 + on * 0.05,
        );
      });
    },
  };
}

/** The arm takes a block from one side and puts it down on the other. */
function arm({ chrome, satin, red, black }: Metals): Sculpture {
  const root = new Group();
  mesh(
    root,
    turned([
      [0, -1],
      [0.44, -1],
      [0.46, -0.94],
      [0.4, -0.88],
      [0.27, -0.84],
      [0.25, -0.76],
      [0, -0.76],
    ]),
    chrome,
  );
  many(root, new CylinderGeometry(0.022, 0.022, 0.03, 6), black, 8, (d, i) => {
    const a = (i / 8) * Math.PI * 2;
    d.position.set(Math.cos(a) * 0.35, -0.865, Math.sin(a) * 0.35);
  });
  const waist = new Group();
  waist.position.y = -0.74;
  root.add(waist);
  mesh(waist, new RoundedBoxGeometry(0.34, 0.34, 0.3, 5, 0.05), satin, 0, 0.1);
  const joint = (parent: Object3D, x: number, y: number, size: number) => {
    const group = new Group();
    group.position.set(x, y, 0);
    parent.add(group);
    mesh(group, new CylinderGeometry(size, size, 0.4, 64), chrome).rotation.x =
      Math.PI / 2;
    mesh(
      group,
      new CylinderGeometry(size * 0.55, size * 0.55, 0.43, 48),
      black,
    ).rotation.x = Math.PI / 2;
    return group;
  };
  const [L1, L2] = [0.86, 0.78];
  const bone = (parent: Object3D, long: number, thick: number) => {
    for (const z of [-0.12, 0.12])
      mesh(
        parent,
        new RoundedBoxGeometry(long, thick, 0.05, 4, 0.02),
        chrome,
        long / 2,
        0,
        z,
      );
    mesh(
      parent,
      new CylinderGeometry(0.035, 0.035, long * 0.8, 24),
      satin,
      long / 2,
    ).rotation.z = Math.PI / 2;
  };
  const shoulder = joint(waist, 0, 0.22, 0.17);
  bone(shoulder, L1, 0.17);
  const elbow = joint(shoulder, L1, 0, 0.14);
  bone(elbow, L2, 0.13);
  const wrist = joint(elbow, L2, 0, 0.09);
  mesh(wrist, new RoundedBoxGeometry(0.12, 0.16, 0.26, 4, 0.03), satin, 0.12);
  const jaws = [-1, 1].map((s) =>
    mesh(
      wrist,
      new RoundedBoxGeometry(0.24, 0.05, 0.1, 3, 0.015),
      chrome,
      0.27,
      s * 0.1,
    ),
  );
  const block = mesh(root, new RoundedBoxGeometry(0.2, 0.2, 0.2, 4, 0.02), red);
  const ease = (n: number) => n * n * n * (n * (n * 6 - 15) + 10);
  const [low, high] = [-0.88, -0.2];
  // Where the hand is through one round: turn, height, grip.
  const plan = [
    [0, high, 0],
    [0, low, 0],
    [0, low, 1],
    [0, high, 1],
    [1, high, 1],
    [1, low, 1],
    [1, low, 0],
    [1, high, 0],
  ];
  let clock = 0;
  return {
    root,
    tick(_, delta, power) {
      clock += delta * 0.95 * power;
      const n = clock % 8;
      const i = Math.floor(n);
      const k = ease(n - i);
      const [p, q] = [plan[i], plan[(i + 1) % 8]];
      // The second round carries the block back.
      const back = Math.floor(clock / 8) % 2;
      const side = p[0] + (q[0] - p[0]) * k;
      const y = p[1] + (q[1] - p[1]) * k;
      const grip = p[2] + (q[2] - p[2]) * k;
      const turn = back ? 1 - side : side;
      const yaw = 0.62 - turn * 1.9;
      const reach = 0.98;
      waist.rotation.y = yaw;
      const ty = y + 0.74 - 0.22 + 0.38;
      const d = Math.min(L1 + L2 - 0.02, Math.hypot(reach, ty));
      const inner = Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
      const lift = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
      shoulder.rotation.z = Math.atan2(ty, reach) + lift;
      elbow.rotation.z = inner - Math.PI;
      wrist.rotation.z = -Math.PI / 2 - shoulder.rotation.z - elbow.rotation.z;
      jaws.forEach(
        (jaw, j) => (jaw.position.y = (j ? 1 : -1) * (0.165 - grip * 0.045)),
      );
      const held = i >= 2 && i < 6;
      const at = held
        ? yaw
        : 0.62 - (back ? (i < 2 ? 1 : 0) : i < 2 ? 0 : 1) * 1.9;
      block.position.set(
        Math.cos(at) * reach,
        held ? Math.max(-0.9, y - 0.02) : -0.9,
        -Math.sin(at) * reach,
      );
      block.rotation.y = at;
    },
  };
}

/** A year: 53 weeks deep, seven days across, each day as tall as its commits. */
function year({ enamel, red, black }: Metals, counts: number[]): Sculpture {
  const root = new Group();
  const most = Math.max(1, ...counts);
  const weeks = Math.ceil(counts.length / 7);
  const step = 0.0375;
  const tall = (count: number) =>
    count ? 0.02 + (count / most) ** 0.6 * 0.62 : 0.007;
  const best = counts.indexOf(most);
  const place = (d: Object3D, i: number) => {
    const h = tall(counts[i]);
    d.position.set(
      (Math.floor(i / 7) - weeks / 2) * step,
      h / 2,
      ((i % 7) - 3) * step,
    );
    d.scale.set(1, h, 1);
  };
  const bar = new BoxGeometry(step * 0.8, 1, step * 0.8);
  many(root, bar, enamel, counts.length, (d, i) => {
    place(d, i);
    if (i === best) d.scale.setScalar(0);
  });
  const top = new Mesh(bar, red);
  place(top, Math.max(0, best));
  root.add(top);
  mesh(
    root,
    new RoundedBoxGeometry(
      weeks * step + 0.07,
      0.05,
      7 * step + 0.07,
      4,
      0.015,
    ),
    black,
    -step / 2,
    -0.03,
  );
  return { root };
}

/**
 * A ring of liquid that goes around a person: behind the head and in front of
 * the chest. It is never the same thickness twice.
 */
function halo({ chrome, red }: Metals): Sculpture {
  const root = new Group();
  const [around, across] = [260, 36];
  const geometry = new TorusGeometry(1, 0.1, across, around);
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  mesh(root, geometry, chrome);
  const drops = Array.from({ length: 7 }, (_, i) =>
    mesh(
      root,
      new SphereGeometry(i === 2 ? 0.05 : 0.018 + (i % 4) * 0.011, 32, 24),
      i === 2 ? red : chrome,
    ),
  );
  const [middle, edge, ahead, along, over] = Array.from(
    { length: 5 },
    () => new Vector3(),
  );
  const line = (a: number, t: number, out: Vector3) =>
    out.set(
      Math.cos(a) * (0.78 + 0.018 * Math.sin(a * 3 + t * 0.7)),
      Math.sin(a) * (0.78 + 0.018 * Math.sin(a * 2 - t * 0.6)),
      0.03 * Math.sin(a * 2 + t * 0.5),
    );
  const thick = (a: number, t: number) =>
    0.03 +
    0.034 * (0.5 + 0.5 * Math.sin(a * 2 - t * 0.55)) ** 2 +
    0.026 * (0.5 + 0.5 * Math.sin(a * 5 + t * 0.8)) ** 4 +
    0.03 * (0.5 + 0.5 * Math.sin(a - t * 0.35)) ** 6;
  return {
    root,
    tick(time) {
      let i = 0;
      const e = 0.01;
      for (let j = 0; j <= across; j++) {
        const turn = (j / across) * Math.PI * 2;
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        for (let k = 0; k <= around; k++, i++) {
          const a = (k / around) * Math.PI * 2;
          line(a, time, middle);
          line(a + e, time, ahead);
          along.copy(ahead).sub(middle).normalize();
          edge.set(Math.cos(a), Math.sin(a), 0);
          edge.addScaledVector(along, -edge.dot(along)).normalize();
          over.crossVectors(along, edge);
          const r = thick(a, time);
          const slope = (thick(a + e, time) - r) / (e * 0.78);
          edge.multiplyScalar(cos).addScaledVector(over, sin);
          p.setXYZ(
            i,
            middle.x + edge.x * r,
            middle.y + edge.y * r,
            middle.z + edge.z * r,
          );
          edge.addScaledVector(along, -slope).normalize();
          n.setXYZ(i, edge.x, edge.y, edge.z);
        }
      }
      p.needsUpdate = n.needsUpdate = true;
      drops.forEach((drop, d) => {
        const a = d * 0.93 + time * (0.16 + (d % 3) * 0.05);
        line(a, time, middle);
        const lift = 0.1 + 0.05 * Math.sin(time * 0.9 + d * 2);
        drop.position
          .copy(middle)
          .multiplyScalar(1 + (d % 2 ? lift : -lift * 0.9));
      });
    },
  };
}

/** The combat robot of the game, painted for this place. */
async function fighter(
  { satin, red }: Metals,
  font: string,
): Promise<Sculpture> {
  const { buildRobot } = await import("./robotModel");
  const model = buildRobot(font);
  model.root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { material } = part;
    if (!(material instanceof MeshStandardMaterial)) return;
    if (material.color.getHex() === 0xd81206) part.material = red;
    else if (material.metalness > 0.8) part.material = satin;
  });
  const holder = new Group();
  holder.add(model.root);
  model.root.position.y = -0.55;
  let spin = 0;
  let roll = 0;
  return {
    root: holder,
    tick(time, delta, power, kick) {
      spin += delta * 26 * power;
      roll += delta * 2.4 * power;
      model.saw.rotation.x = -spin;
      for (const wheel of model.wheels) wheel.rotation.x = -roll;
      model.body.position.y = Math.sin(time * 47) * 0.006 * power + kick * 0.05;
      model.body.rotation.z = Math.sin(time * 31) * 0.003 * power;
    },
  };
}

type Order = { counts: number[]; font: string };
type Maker = (metals: Metals, order: Order) => Sculpture | Promise<Sculpture>;

const makers: Record<string, Maker> = {
  nyaylink: scales,
  "snow-globe": globe,
  "sword-history": sword,
  docsdrive: papers,
  vaani: hand,
  "gurukul-ai": planet,
  fasalsathi: wheat,
  liferpg: die,
  "repo-vitals": heart,
  rocket,
  "paper-plane": plane,
  "alarm-clock": clock,
  "line-robot": follower,
  "robot-arm": arm,
  commits: (metals, { counts }) => year(metals, counts),
  "sports-car": car,
  halo,
  robot: (metals, { font }) => fighter(metals, font),
};
/** These keep the size and the place their maker gave them. */
const own: Record<string, number> = {
  "line-robot": 1,
  "robot-arm": 1,
  halo: 1,
  robot: 0.4,
};

/** Every sculpture stands around its middle. At size 1 it is two units large. */
export async function sculpt(shape: string, metals: Metals, order: Order) {
  const made = await makers[shape]?.(metals, order);
  if (!made) return null;
  made.tick?.(0, 0, 1, 0);
  const holder = new Group();
  holder.add(made.root);
  let size = own[shape];
  if (!size) {
    const box = new Box3().setFromObject(made.root);
    const [wide, middle] = [
      box.getSize(new Vector3()),
      box.getCenter(new Vector3()),
    ];
    made.root.position.sub(middle);
    size = 2 / Math.max(wide.x, wide.y, wide.z);
  }
  return { root: holder, size, tick: made.tick };
}
