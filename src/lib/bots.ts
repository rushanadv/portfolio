import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type Object3D,
  RingGeometry,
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

/** A plate cut to an outline and laid flat, with its top at zero. */
const plate = (outline: [number, number][], thick: number, soft = 0.03) => {
  const shape = new Shape();
  outline.forEach(([x, y], i) => {
    const [px, py] = outline[(i + outline.length - 1) % outline.length];
    const [nx, ny] = outline[(i + 1) % outline.length];
    const before = Math.hypot(px - x, py - y);
    const after = Math.hypot(nx - x, ny - y);
    const from = [
      x + ((px - x) / before) * soft,
      y + ((py - y) / before) * soft,
    ];
    if (i) shape.lineTo(from[0], from[1]);
    else shape.moveTo(from[0], from[1]);
    shape.quadraticCurveTo(
      x,
      y,
      x + ((nx - x) / after) * soft,
      y + ((ny - y) / after) * soft,
    );
  });
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: thick,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geometry.rotateX(Math.PI / 2);
  return geometry;
};

/** A link of an arm: round at both ends, and thinner towards the far one. */
const link = (long: number, from: number, to: number, thick: number) => {
  const shape = new Shape();
  const lean = Math.asin((from - to) / long);
  shape.absarc(0, 0, from, Math.PI / 2 - lean, -Math.PI / 2 + lean, false);
  shape.absarc(long, 0, to, -Math.PI / 2 + lean, Math.PI / 2 - lean, false);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: thick,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 5,
    curveSegments: 32,
  });
  geometry.translate(0, 0, -thick / 2);
  return geometry;
};

/** A circuit board as it looks from above: copper lines, pads and white marks. */
function circuit() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#0d1a45";
  c.fillRect(0, 0, 1024, 1024);
  c.lineWidth = 7;
  c.strokeStyle = "#27418f";
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 64; i++) {
    let [x, y] = [Math.round(next() * 40) * 26, Math.round(next() * 40) * 26];
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      const far = (2 + Math.round(next() * 6)) * 26;
      const way = Math.floor(next() * 8) * (Math.PI / 4);
      x += Math.round(Math.cos(way)) * far;
      y += Math.round(Math.sin(way)) * far;
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = "#dfe8f7";
    c.beginPath();
    c.arc(x, y, 11, 0, 7);
    c.fill();
    c.fillStyle = "#0a101c";
    c.beginPath();
    c.arc(x, y, 4.5, 0, 7);
    c.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  // The outline of a plate is measured in units; the picture covers two of them.
  map.repeat.set(0.62, 0.62);
  map.offset.set(0.5, 0.5);
  return map;
}

export function follower({
  chrome,
  satin,
  azure,
  black,
  white,
  midnight,
  rubber,
  lamp,
}: Metals): Sculpture {
  const root = new Group();
  // The track is one clean line, with short marks beside it.
  const track = new Group();
  track.position.z = -2.6;
  root.add(track);
  const tape = new MeshBasicMaterial({ color: 0x0d121d });
  const line = new RingGeometry(2.5, 2.7, 256, 1);
  line.rotateX(-Math.PI / 2);
  mesh(track, line, tape, 0, -0.33);
  many(track, new BoxGeometry(0.16, 0.004, 0.05), tape, 24, (d, i) => {
    const a = (i / 24) * Math.PI * 2;
    d.position.set(Math.cos(a) * 2.86, -0.33, Math.sin(a) * 2.86);
    d.rotation.y = -a;
  });

  const car = new Group();
  root.add(car);
  const board = [
    new MeshPhysicalMaterial({
      map: circuit(),
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.3,
    }),
    midnight,
  ];
  const pin = new MeshPhysicalMaterial({
    color: 0xc6d2e6,
    metalness: 1,
    roughness: 0.26,
  });
  // The lower board carries the motors, and reaches forward to the eyes.
  mesh(
    car,
    plate(
      [
        [-0.56, -0.2],
        [-0.5, -0.3],
        [-0.42, -0.3],
        [-0.42, -0.25],
        [-0.02, -0.25],
        [-0.02, -0.3],
        [0.12, -0.3],
        [0.3, -0.13],
        [0.62, -0.13],
        [0.62, 0.13],
        [0.3, 0.13],
        [0.12, 0.3],
        [-0.02, 0.3],
        [-0.02, 0.25],
        [-0.42, 0.25],
        [-0.42, 0.3],
        [-0.5, 0.3],
        [-0.56, 0.2],
      ],
      0.03,
      0.02,
    ),
    board,
    0,
    -0.05,
  );
  // The bar of eyes, a little ahead and close to the ground.
  mesh(
    car,
    plate(
      [
        [0.62, -0.5],
        [0.76, -0.46],
        [0.82, -0.2],
        [0.82, 0.2],
        [0.76, 0.46],
        [0.62, 0.5],
        [0.6, 0.2],
        [0.6, -0.2],
      ],
      0.03,
      0.03,
    ),
    board,
    0,
    -0.15,
  );
  for (const z of [-0.09, 0.09]) {
    mesh(
      car,
      new CylinderGeometry(0.022, 0.022, 0.09, 6),
      pin,
      0.605,
      -0.115,
      z,
    );
    mesh(
      car,
      new CylinderGeometry(0.028, 0.028, 0.018, 24),
      chrome,
      0.605,
      -0.036,
      z,
    );
  }
  const spot = (i: number) => (i - 3.5) * 0.114;
  const edge = (z: number) => 0.775 - Math.abs(z) * 0.1;
  const eyes = Array.from({ length: 8 }, (_, i) => {
    const [x, z] = [edge(spot(i)), spot(i)];
    mesh(
      car,
      new RoundedBoxGeometry(0.06, 0.05, 0.075, 3, 0.01),
      black,
      x,
      -0.13,
      z,
    );
    return mesh(
      car,
      new SphereGeometry(0.02, 20, 14),
      lamp.clone(),
      x + 0.012,
      -0.1,
      z,
    );
  });

  // The upper deck: a battery under a strap, and the small computer.
  for (const x of [-0.46, 0.1])
    for (const z of [-0.17, 0.17]) {
      mesh(car, new CylinderGeometry(0.022, 0.022, 0.17, 6), pin, x, 0.035, z);
      mesh(
        car,
        new CylinderGeometry(0.03, 0.03, 0.016, 24),
        chrome,
        x,
        0.142,
        z,
      );
    }
  mesh(
    car,
    plate(
      [
        [-0.54, -0.22],
        [0.12, -0.22],
        [0.2, -0.12],
        [0.2, 0.12],
        [0.12, 0.22],
        [-0.54, 0.22],
      ],
      0.024,
      0.05,
    ),
    board,
    0,
    0.132,
  );
  mesh(
    car,
    new RoundedBoxGeometry(0.36, 0.12, 0.25, 6, 0.028),
    azure,
    -0.3,
    0.2,
  );
  mesh(
    car,
    new RoundedBoxGeometry(0.07, 0.135, 0.275, 4, 0.02),
    rubber,
    -0.33,
    0.2,
  );
  for (const [z, material] of [
    [-0.03, white],
    [0.0, azure],
    [0.03, black],
  ] as const)
    mesh(
      car,
      tube(
        [
          v(-0.12, 0.2, z),
          v(-0.06, 0.25, z * 1.4),
          v(-0.01, 0.23, z * 2),
          v(0.0, 0.17, z * 2.4),
        ],
        0.0095,
        40,
        10,
      ),
      material,
    );
  const mind = new Group();
  mind.position.set(0.075, 0.155, 0);
  car.add(mind);
  mesh(mind, new RoundedBoxGeometry(0.18, 0.018, 0.34, 2, 0.006), black);
  const core = mesh(
    mind,
    new RoundedBoxGeometry(0.09, 0.022, 0.09, 3, 0.006),
    rubber,
    0,
    0.018,
    0.02,
  );
  core.rotation.y = Math.PI / 4;
  mesh(
    mind,
    new RoundedBoxGeometry(0.075, 0.04, 0.06, 4, 0.012),
    chrome,
    0,
    0.026,
    -0.155,
  );
  many(mind, new BoxGeometry(0.009, 0.034, 0.009), pin, 24, (d, i) =>
    d.position.set(i < 12 ? -0.078 : 0.078, 0.02, -0.132 + (i % 12) * 0.024),
  );
  const alive = new MeshBasicMaterial({ color: 0x7fa6ff });
  mesh(mind, new SphereGeometry(0.01, 12, 10), alive, 0.03, 0.016, 0.1);
  // A flat cable from the eyes to the computer.
  mesh(
    car,
    tube(
      [
        v(0.63, -0.13),
        v(0.56, 0.02),
        v(0.42, 0.13),
        v(0.26, 0.2),
        v(0.17, 0.165),
      ],
      0.01,
      60,
      20,
    ),
    white,
  ).scale.z = 6;

  // Two geared motors, each with its wheel.
  const wheels = [-1, 1].map((s) => {
    const motor = new Group();
    motor.position.set(-0.22, -0.115, 0);
    car.add(motor);
    mesh(
      motor,
      new RoundedBoxGeometry(0.12, 0.1, 0.09, 3, 0.008),
      pin,
      0,
      0,
      s * 0.25,
    );
    mesh(
      motor,
      new CylinderGeometry(0.052, 0.052, 0.15, 40),
      chrome,
      0,
      0,
      s * 0.13,
    ).rotation.x = Math.PI / 2;
    mesh(
      motor,
      new CylinderGeometry(0.018, 0.018, 0.2, 20),
      satin,
      0,
      0,
      s * 0.36,
    ).rotation.x = Math.PI / 2;
    const wheel = new Group();
    wheel.position.set(-0.22, -0.115, s * 0.42);
    car.add(wheel);
    // A soft tyre with a grip, on a rim with five spokes.
    const tyre = mesh(
      wheel,
      turned([
        [0.155, -0.075],
        [0.198, -0.078],
        [0.213, -0.062],
        [0.216, 0],
        [0.213, 0.062],
        [0.198, 0.078],
        [0.155, 0.075],
      ]),
      rubber,
    );
    tyre.rotation.x = Math.PI / 2;
    many(
      wheel,
      new RoundedBoxGeometry(0.016, 0.022, 0.132, 2, 0.005),
      rubber,
      44,
      (d, i) => {
        const a = (i / 44) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.213, Math.sin(a) * 0.213, 0);
        d.rotation.z = a + Math.PI / 2;
      },
    );
    mesh(wheel, new TorusGeometry(0.15, 0.017, 16, 80), white, 0, 0, s * 0.06);
    mesh(
      wheel,
      new CylinderGeometry(0.152, 0.152, 0.1, 64, 1, true),
      white,
    ).rotation.x = Math.PI / 2;
    many(
      wheel,
      new RoundedBoxGeometry(0.12, 0.036, 0.03, 3, 0.01),
      white,
      5,
      (d, i) => {
        const a = (i / 5) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, s * 0.045);
        d.rotation.z = a;
      },
    );
    mesh(
      wheel,
      new CylinderGeometry(0.044, 0.044, 0.07, 32),
      white,
      0,
      0,
      s * 0.04,
    ).rotation.x = Math.PI / 2;
    mesh(
      wheel,
      new CylinderGeometry(0.02, 0.02, 0.02, 6),
      chrome,
      0,
      0,
      s * 0.08,
    ).rotation.x = Math.PI / 2;
    return wheel;
  });
  // It rests on one steel ball in front.
  mesh(car, new CylinderGeometry(0.075, 0.06, 0.14, 40), black, 0.44, -0.15);
  mesh(car, new SphereGeometry(0.058, 32, 20), chrome, 0.44, -0.27);
  return {
    root,
    tick(time, delta, power) {
      track.rotation.y += delta * 0.22 * power;
      // It drifts, sees that, and corrects itself.
      const drift = Math.sin(time * 1.7) * 0.6 + Math.sin(time * 2.9) * 0.4;
      car.position.z = drift * 0.05;
      car.rotation.y = -Math.cos(time * 1.7) * 0.05;
      for (const wheel of wheels) wheel.rotation.z -= delta * 3 * power;
      alive.color.setScalar(time % 1 < 0.5 ? 1.6 : 0.15);
      eyes.forEach((eye, i) => {
        const on = Math.exp(-((spot(i) + car.position.z) ** 2) * 160);
        (eye.material as MeshBasicMaterial).color.setRGB(
          0.03 + on * 0.9,
          0.06 + on * 1.5,
          0.16 + on * 3,
        );
      });
    },
  };
}

export function arm({
  chrome,
  satin,
  white,
  black,
  azure,
  ocean,
  rubber,
}: Metals): Sculpture {
  const root = new Group();
  const reach = 0.98;
  const [here, there] = [0.62, -1.28];
  // A heavy foot, bolted down.
  mesh(
    root,
    turned([
      [0, -1.03],
      [0.44, -1.03],
      [0.45, -0.97],
      [0.43, -0.95],
      [0.32, -0.94],
      [0.3, -0.88],
      [0.28, -0.76],
      [0, -0.76],
    ]),
    black,
  );
  many(
    root,
    new CylinderGeometry(0.028, 0.028, 0.035, 6),
    chrome,
    8,
    (d, i) => {
      const a = (i / 8) * Math.PI * 2;
      d.position.set(Math.cos(a) * 0.375, -0.93, Math.sin(a) * 0.375);
    },
  );
  // Where the block is taken from, and where it goes.
  for (const at of [here, there]) {
    const [x, z] = [Math.cos(at) * reach, -Math.sin(at) * reach];
    mesh(root, new CylinderGeometry(0.21, 0.22, 0.03, 64), black, x, -1.018, z);
    mesh(
      root,
      new TorusGeometry(0.175, 0.008, 10, 80),
      white,
      x,
      -1.002,
      z,
    ).rotation.x = Math.PI / 2;
  }
  const waist = new Group();
  waist.position.y = -0.74;
  root.add(waist);
  mesh(
    waist,
    turned([
      [0, -0.03],
      [0.27, -0.03],
      [0.285, 0],
      [0.27, 0.05],
      [0.21, 0.09],
      [0, 0.09],
    ]),
    white,
  );
  for (const z of [-0.2, 0.2]) {
    const cheek = mesh(waist, link(0.24, 0.17, 0.155, 0.05), white, 0, 0, z);
    cheek.rotation.z = Math.PI / 2;
    cheek.position.y = 0;
  }
  // The motor that lifts it all, behind the shoulder.
  mesh(
    waist,
    new CylinderGeometry(0.1, 0.1, 0.26, 48),
    black,
    -0.17,
    0.12,
  ).rotation.x = Math.PI / 2;

  /** A joint: a dark drum with a ring of bolts and a cap on either side. */
  const joint = (
    parent: Object3D,
    x: number,
    y: number,
    size: number,
    wide: number,
  ) => {
    const group = new Group();
    group.position.set(x, y, 0);
    parent.add(group);
    mesh(group, new CylinderGeometry(size, size, wide, 64), black).rotation.x =
      Math.PI / 2;
    for (const s of [-1, 1]) {
      const cap = mesh(
        group,
        turned([
          [0, 0.026],
          [size * 0.5, 0.024],
          [size * 0.62, 0.012],
          [size * 0.66, 0],
        ]),
        satin,
        0,
        0,
        (s * wide) / 2,
      );
      cap.rotation.x = (s * Math.PI) / 2;
      many(
        group,
        new CylinderGeometry(size * 0.075, size * 0.075, 0.016, 6),
        chrome,
        8,
        (d, i) => {
          const a = (i / 8) * Math.PI * 2;
          d.position.set(
            Math.cos(a) * size * 0.82,
            Math.sin(a) * size * 0.82,
            (s * wide) / 2,
          );
          d.rotation.x = Math.PI / 2;
        },
      );
    }
    return group;
  };
  const [L1, L2] = [0.86, 0.78];
  const shoulder = joint(waist, 0, 0.22, 0.135, 0.5);
  for (const z of [-0.115, 0.115])
    mesh(shoulder, link(L1, 0.145, 0.115, 0.05), white, 0, 0, z);
  mesh(
    shoulder,
    new RoundedBoxGeometry(0.42, 0.13, 0.17, 5, 0.03),
    black,
    L1 * 0.48,
  );
  const elbow = joint(shoulder, L1, 0, 0.1, 0.35);
  mesh(elbow, link(L2, 0.105, 0.07, 0.11), white);
  for (const z of [-0.075, 0.075])
    mesh(elbow, link(L2 * 0.5, 0.045, 0.034, 0.004), black, L2 * 0.24, 0, z);
  // Its motor sits behind the elbow as a counterweight.
  mesh(
    elbow,
    new CylinderGeometry(0.075, 0.075, 0.2, 48),
    black,
    -0.14,
  ).rotation.z = Math.PI / 2;
  mesh(
    elbow,
    new CylinderGeometry(0.06, 0.06, 0.03, 48),
    satin,
    -0.25,
  ).rotation.z = Math.PI / 2;
  // A hose along the arm.
  mesh(
    shoulder,
    tube(
      [
        v(0.02, 0.12, 0.2),
        v(0.2, 0.19, 0.2),
        v(L1 * 0.6, 0.17, 0.2),
        v(L1 - 0.02, 0.1, 0.2),
      ],
      0.02,
      60,
      14,
    ),
    rubber,
  );
  mesh(
    elbow,
    tube(
      [
        v(0.02, 0.09, 0.14),
        v(0.2, 0.15, 0.1),
        v(L2 * 0.65, 0.12, 0.07),
        v(L2 - 0.02, 0.07, 0.07),
      ],
      0.016,
      60,
      14,
    ),
    rubber,
  );
  const wrist = joint(elbow, L2, 0, 0.066, 0.19);
  mesh(
    wrist,
    new CylinderGeometry(0.06, 0.06, 0.08, 48),
    satin,
    0.075,
  ).rotation.z = Math.PI / 2;
  mesh(
    wrist,
    new CylinderGeometry(0.085, 0.085, 0.022, 48),
    white,
    0.115,
  ).rotation.z = Math.PI / 2;
  mesh(wrist, new RoundedBoxGeometry(0.075, 0.4, 0.14, 5, 0.02), black, 0.16);
  mesh(wrist, new RoundedBoxGeometry(0.02, 0.36, 0.05, 3, 0.006), chrome, 0.2);
  // Two fingers on a rail, with rubber where they touch.
  const jaws = [-1, 1].map((s) => {
    const jaw = new Group();
    wrist.add(jaw);
    mesh(
      jaw,
      new RoundedBoxGeometry(0.05, 0.075, 0.12, 4, 0.012),
      satin,
      0.215,
      s * 0.012,
    );
    mesh(
      jaw,
      new RoundedBoxGeometry(0.21, 0.03, 0.1, 4, 0.012),
      satin,
      0.33,
      s * 0.018,
    );
    mesh(
      jaw,
      new RoundedBoxGeometry(0.11, 0.018, 0.09, 3, 0.007),
      rubber,
      0.375,
      s * -0.004,
    );
    return jaw;
  });
  const block = new Group();
  root.add(block);
  mesh(block, new RoundedBoxGeometry(0.2, 0.2, 0.2, 6, 0.024), azure);
  mesh(block, new RoundedBoxGeometry(0.204, 0.06, 0.204, 4, 0.012), ocean);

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
      const yaw = here + turn * (there - here);
      waist.rotation.y = yaw;
      const ty = y + 0.74 - 0.22 + 0.38;
      const d = Math.min(L1 + L2 - 0.02, Math.hypot(reach, ty));
      const inner = Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
      const lift = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
      shoulder.rotation.z = Math.atan2(ty, reach) + lift;
      elbow.rotation.z = inner - Math.PI;
      wrist.rotation.z = -Math.PI / 2 - shoulder.rotation.z - elbow.rotation.z;
      jaws.forEach(
        (jaw, j) => (jaw.position.y = (j ? 1 : -1) * (0.165 - grip * 0.05)),
      );
      const held = i >= 2 && i < 6;
      const at = held
        ? yaw
        : here + (back ? (i < 2 ? 1 : 0) : i < 2 ? 0 : 1) * (there - here);
      block.position.set(
        Math.cos(at) * reach,
        held ? Math.max(-0.9, y - 0.02) : -0.9,
        -Math.sin(at) * reach,
      );
      block.rotation.y = at;
    },
  };
}
