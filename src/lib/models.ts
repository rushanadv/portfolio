import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { egg, limb, pour, solidify, type Field } from "./melt";
import {
  many,
  mesh,
  tube,
  turned,
  v,
  type Metals,
  type Sculpture,
} from "./parts";

/** Scales of justice. The pans swing; the pivot is cream. */
function scales({ cobalt, cream, chrome }: Metals): Sculpture {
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
      [0.11, -0.3],
      [0.17, -0.2],
      [0.11, -0.1],
      [0.095, 0.3],
      [0.085, 0.58],
      [0.15, 0.68],
      [0.08, 0.78],
      [0, 0.8],
    ]),
    cobalt,
  );
  mesh(
    root,
    new TorusGeometry(0.55, 0.045, 16, 96),
    chrome,
    0,
    -0.93,
  ).rotation.x = Math.PI / 2;
  mesh(root, new SphereGeometry(0.16, 48, 32), cream, 0, 0.72);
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
    cobalt,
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
      0.062,
      120,
    ),
    cobalt,
  );
  const pans = [-1, 1].map((side) => {
    const pan = new Group();
    pan.position.set(side * 0.98, 0, 0);
    beam.add(pan);
    mesh(pan, new SphereGeometry(0.09, 32, 24), cream);
    const link = new TorusGeometry(0.024, 0.009, 8, 18);
    for (let c = 0; c < 3; c++) {
      const angle = (c / 3) * Math.PI * 2 + 0.5;
      const end = v(Math.cos(angle) * 0.4, -0.92, Math.sin(angle) * 0.4);
      many(pan, link, chrome, 26, (dummy, i) => {
        const k = (i + 0.5) / 26;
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
        [0, -1.06],
        [0.2, -1.04],
        [0.36, -0.96],
        [0.42, -0.89],
        [0.46, -0.87],
        [0.48, -0.91],
        [0.4, -1.03],
        [0.2, -1.13],
        [0, -1.15],
      ]),
      cream,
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

/** The car of axlr8 itself, from the game's own code. */
async function car({
  coral,
  chrome,
  black,
  cream,
  lamp,
}: Metals): Promise<Sculpture> {
  const data = await fetch("/model/axlr8-car.bin").then((r) => {
    if (!r.ok) throw new Error("No car");
    // Packed by hand: servers only squeeze files they know.
    const plain = r.body!.pipeThrough(new DecompressionStream("gzip"));
    return new Response(plain).arrayBuffer();
  });
  const root = new Group();
  const parts = [coral, black, chrome, cream, lamp];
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

/** A snow globe with a small house, for a window onto the weather. */
function globe({ violet, green, coral, cream, red, glass }: Metals): Sculpture {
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
    violet,
  );
  mesh(root, new TorusGeometry(0.68, 0.035, 20, 96), red, 0, -0.86).rotation.x =
    Math.PI / 2;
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
        turned(
          [
            [0, -tall * 0.17],
            [tall * (0.33 - i * 0.07), -tall * 0.17],
            [tall * (0.37 - i * 0.07), -tall * 0.11],
            [tall * (0.2 - i * 0.04), tall * 0.06],
            [tall * 0.03, tall * 0.21],
            [0, tall * 0.22],
          ],
          40,
          30,
        ),
        green,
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
    new RoundedBoxGeometry(0.34, 0.24, 0.28, 6, 0.04),
    coral,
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
      bevelSize: 0.03,
      bevelThickness: 0.03,
    }),
    cream,
    0.14,
    -0.08,
    0.04,
  );
  // One window is lit: somebody is looking out.
  const lit = new MeshBasicMaterial({ color: 0xffd45a });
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

function sword({ chrome, coral, red, cobalt }: Metals): Sculpture {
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
      0.125 *
      (1 - k * 0.32) *
      Math.min(1, Math.sqrt(Math.max(0, (1 - k) / 0.13)));
    for (const [x, z] of section)
      points.push(x * w, -0.42 + k * 1.52, z * Math.min(w, 0.1) * 0.42);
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
  const steel = chrome.clone();
  steel.color.set(0xe6edf6);
  steel.roughness = 0.16;
  steel.side = DoubleSide;
  mesh(root, flat, steel);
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
      0.056,
      80,
      24,
    ),
    red,
  );
  for (const x of [-0.365, 0.365])
    mesh(root, new SphereGeometry(0.085, 32, 24), red, x, -0.35);
  mesh(root, new CylinderGeometry(0.06, 0.066, 0.42, 40), cobalt, 0, -0.68);
  many(root, new TorusGeometry(0.066, 0.014, 12, 48), chrome, 6, (dummy, i) => {
    dummy.position.y = -0.53 - i * 0.062;
    dummy.rotation.set(Math.PI / 2, 0.16, 0);
  });
  mesh(
    root,
    turned(
      [
        [0, -0.86],
        [0.09, -0.88],
        [0.13, -0.95],
        [0.13, -1.01],
        [0.08, -1.09],
        [0, -1.1],
      ],
      48,
      40,
    ),
    red,
  );
  mesh(root, new SphereGeometry(0.075, 32, 24), coral, 0, -0.98, 0.09);
  return { root };
}

/** Sheets that fan around a spine, each a little further on. */
function papers({
  cream,
  red,
  cobalt,
  mint,
  pink,
  slate,
  chrome,
}: Metals): Sculpture {
  const root = new Group();
  const count = 15;
  const sheets: Group[] = [];
  for (let i = 0; i < count; i++) {
    const leaf = new Group();
    leaf.position.y = -0.98 + (i / (count - 1)) * 1.96;
    root.add(leaf);
    sheets.push(leaf);
    const geometry = new RoundedBoxGeometry(1.12, 0.07, 0.8, 6, 0.034);
    mesh(
      leaf,
      geometry,
      [cream, cobalt, cream, red, cream, mint, cream, pink][i % 8],
      0.3,
      0,
      0,
    );
    // Lines of writing stand up from every page.
    many(
      leaf,
      new RoundedBoxGeometry(1, 0.03, 0.034, 3, 0.014),
      slate,
      6,
      (dummy, k) => {
        const long = k % 4 === 3 ? 0.45 : 0.84 - ((k * 7 + i * 3) % 5) * 0.05;
        dummy.position.set(-0.14 + long / 2, 0.036, -0.27 + k * 0.108);
        dummy.scale.x = long;
      },
    );
  }
  mesh(root, new CylinderGeometry(0.06, 0.06, 2.24, 32), chrome);
  return {
    root,
    tick(time) {
      sheets.forEach((leaf, i) => {
        leaf.rotation.y =
          i * 0.36 + time * 0.12 + Math.sin(time * 0.6 + i * 0.3) * 0.12;
      });
    },
  };
}

/** An open hand that has just been poured. */
async function hand({ mint, red }: Metals): Promise<Sculpture> {
  const root = new Group();
  // A finger is as thick at its joints as between them, like a glove full of air.
  const finger = (r: number, ...points: [number, number, number][]): Field => {
    const bones = points
      .slice(1)
      .map((to, i) => limb(points[i], to, r * (1 - i * 0.03)));
    return (x, y, z) => Math.min(...bones.map((bone) => bone(x, y, z)));
  };
  const parts: Field[] = [
    limb([0.01, -1.05, 0], [0.01, -0.5, 0], 0.21, 0.24),
    egg([0.02, -0.24, 0.0], [0.42, 0.44, 0.2]),
    finger(0.125, [-0.24, -0.02, 0], [-0.35, 0.36, 0.02], [-0.4, 0.62, 0.08]),
    finger(0.13, [-0.06, 0.04, 0], [-0.1, 0.5, 0.02], [-0.11, 0.82, 0.07]),
    finger(0.125, [0.13, 0.02, 0], [0.18, 0.44, 0.02], [0.21, 0.72, 0.08]),
    finger(0.11, [0.3, -0.08, 0], [0.42, 0.2, 0.02], [0.49, 0.42, 0.08]),
    finger(0.135, [-0.2, -0.36, 0.04], [-0.5, -0.12, 0.1], [-0.68, 0.14, 0.13]),
  ];
  mesh(root, await solidify(pour(parts, 0.075), 1.3, 120), mint);
  mesh(
    root,
    new TorusGeometry(0.23, 0.07, 24, 96),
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
function planet({
  violet,
  lilac,
  pink,
  red,
  cream,
  chrome,
}: Metals): Sculpture {
  const root = new Group();
  mesh(root, new SphereGeometry(0.56, 128, 96), violet);
  const rings = new Group();
  rings.rotation.set(0.32, 0, 0.3);
  root.add(rings);
  for (const [r, w, material] of [
    [0.82, 0.075, lilac],
    [0.98, 0.055, red],
    [1.11, 0.04, pink],
  ] as const) {
    const ring = mesh(rings, new TorusGeometry(r, w, 20, 160), material);
    ring.rotation.x = Math.PI / 2;
    ring.scale.z = 0.42;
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
      new SphereGeometry(i % 5 ? 0.042 : 0.075, 24, 16),
      i % 5 ? cream : red,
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
      mesh(map, tube([p, mid, q], 0.011, 16, 8), chrome);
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
function wheat({ red, straw, green }: Metals): Sculpture {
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
  const awn = new CylinderGeometry(0.0025, 0.0085, 1, 8);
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
    mesh(ear, new TubeGeometry(line, 80, 0.024, 14), green);
    const count = 32;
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
      dummy.position.copy(line.getPoint(k)).addScaledVector(side, 0.062 * size);
      const way = up
        .clone()
        .addScaledVector(side, awns ? 0.34 : 0.5)
        .normalize();
      dummy.quaternion.setFromUnitVectors(v(0, 1), way);
      if (awns) dummy.scale.set(1, 0.42 * size, 1);
      else dummy.scale.set(0.062 * size, 0.118 * size, 0.054 * size);
    };
    many(ear, kernel, e === 1 ? red : straw, count, (d, i) =>
      grain(d, i, false),
    );
    const end = mesh(ear, kernel, e === 1 ? red : straw);
    end.position.copy(line.getPoint(1));
    end.quaternion.setFromUnitVectors(v(0, 1), line.getTangent(1));
    end.scale.set(0.045, 0.09, 0.04);
    many(ear, awn, straw, count, (d, i) => grain(d, i, true));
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
      const w = 0.11 * Math.sin(Math.PI * k ** 0.55) + 0.003;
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
    const steel = green.clone();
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
function die({ violet, pink }: Metals): Sculpture {
  const root = new Group();
  const solid = new IcosahedronGeometry(1, 0);
  const p = solid.getAttribute("position");
  const [a, b, c, centre, normal] = Array.from(
    { length: 5 },
    () => new Vector3(),
  );
  mesh(root, new IcosahedronGeometry(0.965, 0), violet);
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
    const r = a.distanceTo(centre) * 0.83;
    const shape = new Shape();
    for (let i = 0; i < 3; i++) {
      const t = Math.PI / 2 + (i / 3) * Math.PI * 2;
      if (i) shape.lineTo(Math.cos(t) * r, Math.sin(t) * r);
      else shape.moveTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    mesh(
      face,
      new ExtrudeGeometry(shape, {
        depth: 0.03,
        bevelSize: 0.045,
        bevelThickness: 0.045,
        bevelSegments: 8,
      }),
      pink,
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
      color: number === 20 ? 0xffc21a : 0xfff4ec,
    });
    mark.alphaMap = new CanvasTexture(canvas);
    mark.transparent = true;
    mark.polygonOffset = true;
    mark.polygonOffsetFactor = -2;
    mesh(face, new PlaneGeometry(0.58, 0.58), mark, 0, -0.02, 0.0475);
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
async function heart({ coral, cobalt, red }: Metals): Promise<Sculpture> {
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
  // The muscle, the vessels that carry blood away, and those that bring it back.
  const muscle = new Group();
  root.add(muscle);
  mesh(
    muscle,
    await solidify(
      pour([...body.slice(0, 4), pour(veins, 0.03)], 0.1),
      1.3,
      110,
    ),
    coral,
  );
  mesh(muscle, await solidify(pour(body.slice(4, 11), 0.07), 1.3, 110), red);
  mesh(muscle, await solidify(pour(body.slice(11), 0.07), 1.3, 110), cobalt);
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

export const models = {
  nyaylink: scales,
  "sports-car": car,
  "snow-globe": globe,
  "sword-history": sword,
  docsdrive: papers,
  vaani: hand,
  "gurukul-ai": planet,
  fasalsathi: wheat,
  liferpg: die,
  "repo-vitals": heart,
};
