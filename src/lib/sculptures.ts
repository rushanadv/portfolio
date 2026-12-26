import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Box3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { many, mesh, turned, type Metals, type Sculpture } from "./parts";
import { models } from "./models";

export { mixMetals } from "./parts";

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
    if (material.color.getHex() === 0xffb80f) part.material = red;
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
  ...models,
  "line-robot": follower,
  "robot-arm": arm,
  commits: (metals, { counts }) => year(metals, counts),
  robot: (metals, { font }) => fighter(metals, font),
};
/** These keep the size and the place their maker gave them. */
const own: Record<string, number> = {
  "line-robot": 1,
  "robot-arm": 1,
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
