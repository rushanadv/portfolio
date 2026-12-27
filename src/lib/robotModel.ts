import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** A robot, one unit to about 20 cm. It faces down the negative z axis. */
export interface RobotModel {
  root: Group;
  /** Everything above the wheels, so it can lean. */
  body: Group;
  saw: Group;
  /** Left and right by turns, front to back. */
  wheels: Group[];
  wheelRadius: number;
  lamp: MeshBasicMaterial;
}

const WHEEL = 0.52;

/** Brushed and scratched, so flat steel catches the light unevenly. */
function scratches() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#8a8a8a";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 1500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const long = 6 + Math.random() * 70;
    const turn = (Math.random() - 0.5) * (i % 9 ? 0.25 : 3);
    const light = 70 + Math.random() * 150;
    context.strokeStyle = `rgba(${light},${light},${light},${i % 9 ? 0.16 : 0.6})`;
    context.lineWidth = i % 9 ? 1 : 1.4;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long);
    context.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(0.6, 0.6);
  return texture;
}

/** The name on the lid, painted like a stencil. */
function plate(font: string, text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#15110a";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `850 210px ${font}`;
  context.fillText(text, 512, 140, 980);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Cut a side view (forward, up) and give it a width. */
function cut(points: [number, number][], width: number, x = 0, bevel = 0.025) {
  const shape = new Shape();
  points.forEach(([forward, up], i) =>
    i ? shape.lineTo(forward, up) : shape.moveTo(forward, up),
  );
  const geometry = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  geometry.rotateY(Math.PI / 2);
  geometry.translate(x, 0, 0);
  return geometry;
}

const bolt = (x: number, y: number, z: number, size = 0.05) => {
  const geometry = new CylinderGeometry(size, size, 0.05, 6);
  geometry.translate(x, y, z);
  return geometry;
};

/** Lies along the axle. */
const drum = (radius: number, width: number, x = 0, sides = 24) => {
  const geometry = new CylinderGeometry(radius, radius, width, sides);
  geometry.rotateZ(Math.PI / 2);
  geometry.translate(x, 0, 0);
  return geometry;
};

const join = (parts: BufferGeometry[]) => {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(flat)!;
  parts.forEach((part) => part.dispose());
  return merged;
};

/** The metals and paints both robots are made of. */
function finishes(colour: number) {
  const rough = scratches();
  return {
    steel: new MeshStandardMaterial({
      color: 0x9ea2a8,
      metalness: 0.88,
      roughness: 0.62,
      roughnessMap: rough,
      bumpMap: rough,
      bumpScale: 0.6,
    }),
    paint: new MeshStandardMaterial({
      color: colour,
      metalness: 0.25,
      roughness: 0.7,
      roughnessMap: rough,
    }),
    black: new MeshStandardMaterial({
      color: 0x1b1b1e,
      metalness: 0.5,
      roughness: 0.55,
    }),
    rubber: new MeshStandardMaterial({ color: 0x141415, roughness: 0.92 }),
    blade: new MeshStandardMaterial({
      color: 0xdfe2e6,
      metalness: 0.95,
      roughness: 0.4,
      roughnessMap: rough,
    }),
    lamp: new MeshBasicMaterial({ color: 0x7fa6ff }),
  };
}

function add(
  parent: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial | MeshBasicMaterial,
) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A tyre with two rows of lugs, and a rim with five spokes. */
function wheelParts() {
  const lugs = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI * 2 + (i % 2 ? Math.PI / 36 : 0);
    const lug = new BoxGeometry(0.25, 0.09, 0.11);
    lug.translate(i % 2 ? 0.14 : -0.14, WHEEL - 0.045, 0);
    lug.rotateX(angle);
    return lug;
  });
  const ring = new TorusGeometry(0.4, 0.075, 8, 32);
  ring.rotateY(Math.PI / 2);
  const tyre = join([
    drum(0.455, 0.46, 0, 36),
    ring.clone().translate(0.2, 0, 0),
    ring.clone().translate(-0.2, 0, 0),
    ...lugs,
  ]);
  const spokes = [-1, 1].flatMap((sideways) =>
    Array.from({ length: 5 }, (_, i) => {
      const spoke = new BoxGeometry(0.05, 0.27, 0.085);
      spoke.translate(sideways * 0.255, 0.16, 0);
      spoke.rotateX((i / 5) * Math.PI * 2);
      return spoke;
    }),
  );
  const lip = new TorusGeometry(0.31, 0.028, 8, 32);
  lip.rotateY(Math.PI / 2);
  const rim = join([
    ...spokes,
    lip.clone().translate(0.25, 0, 0),
    lip.translate(-0.25, 0, 0),
    drum(0.085, 0.6, 0, 6),
  ]);
  ring.dispose();
  return { tyre, rim };
}

export function buildRobot(font: string): RobotModel {
  const { steel, paint, black, rubber, blade, lamp } = finishes(0x2a5ae0);
  const root = new Group();
  const body = new Group();
  root.add(body);

  // Hull: a low tray with a painted lid.
  add(
    body,
    join([
      cut(
        [
          [-1.42, 0.3],
          [1.0, 0.3],
          [1.0, 0.74],
          [-1.3, 0.74],
          [-1.42, 0.6],
        ],
        1.5,
      ),
      drum(0.09, 2.3).translate(0, WHEEL, 0.92),
      drum(0.09, 2.3).translate(0, WHEEL, -0.78),
    ]),
    black,
  );
  add(
    body,
    cut(
      [
        [-1.36, 0.76],
        [0.42, 0.76],
        [0.42, 0.84],
        [-1.3, 0.84],
      ],
      1.46,
    ),
    paint,
  );
  const name = new Mesh(
    new PlaneGeometry(1.24, 0.31),
    new MeshBasicMaterial({ map: plate(font, "RUSHAN"), transparent: true }),
  );
  name.rotation.set(-Math.PI / 2, 0, 0);
  name.position.set(0, 0.869, 0.86);
  body.add(name);

  // Motor, its belt cover and the switch on top.
  const motor = drum(0.23, 0.72, 0, 28);
  motor.translate(-0.24, 1.0, 0.1);
  const fins = Array.from({ length: 7 }, (_, i) =>
    drum(0.265, 0.03, -0.5 + i * 0.09, 28).translate(0, 1.0, 0.1),
  );
  add(body, join([motor, ...fins]), steel);
  add(
    body,
    cut(
      [
        [-0.32, 0.86],
        [0.0, 0.8],
        [1.25, 0.98],
        [1.42, 1.2],
        [1.2, 1.38],
        [-0.16, 1.28],
        [-0.36, 1.1],
      ],
      0.1,
      0.3,
    ),
    black,
  );
  add(
    body,
    new CylinderGeometry(0.075, 0.075, 0.07, 16).translate(0.52, 0.89, 0.42),
    lamp,
  );

  // Wedge: three plates with a slot for the blade.
  const slope = (front: number): [number, number][] => [
    [0.86, 0.12],
    [front, 0.07],
    [front, 0.13],
    [1.02, 0.84],
    [0.86, 0.84],
  ];
  const slot = 0.34;
  const side = (2.2 - slot) / 2;
  add(
    body,
    join([
      cut(slope(2.28), side, -(slot + side) / 2),
      cut(slope(2.28), side, (slot + side) / 2),
      cut(
        [
          [0.86, 0.12],
          [1.1, 0.12],
          [0.98, 0.42],
          [0.86, 0.42],
        ],
        slot,
      ),
    ]),
    steel,
  ).name = "wedge";
  const tilt = Math.atan2(0.71, 1.26);
  const onSlope = (x: number, forward: number) => {
    const geometry = new CylinderGeometry(0.055, 0.055, 0.05, 6);
    geometry.rotateX(-tilt);
    geometry.translate(x, 0.87 - (forward - 1.02) * 0.563, -forward - 0.012);
    return geometry;
  };

  // Frame that holds the blade.
  const frame: [number, number][] = [
    [0.5, 0.78],
    [1.52, 0.56],
    [1.36, 1.3],
    [1.2, 1.44],
    [1.02, 1.36],
  ];
  const sawAt = { y: 1.2, z: -1.2, radius: 0.98 };
  add(body, join([cut(frame, 0.12, -0.3), cut(frame, 0.12, 0.44)]), paint);
  add(
    body,
    join([
      ...[-0.95, -0.4, 0.4, 0.95].flatMap((x) => [
        onSlope(x, 1.2),
        onSlope(x, 1.95),
      ]),
      ...[-0.64, 0.64].flatMap((x) =>
        [-0.3, 0.4, 1.24].map((z) => bolt(x, 0.88, z)),
      ),
      drum(0.13, 0.08, -0.4, 6).translate(0, sawAt.y, sawAt.z),
      drum(0.13, 0.08, 0.54, 6).translate(0, sawAt.y, sawAt.z),
    ]),
    steel,
  );

  // Blade: 18 hooked teeth, six slots and a hub.
  const teeth = 18;
  const outline = new Shape();
  for (let i = 0; i < teeth; i++) {
    const at = (n: number, r: number): [number, number] => {
      const angle = ((i + n) / teeth) * Math.PI * 2;
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    };
    if (i === 0) outline.moveTo(...at(0, 0.82));
    outline.lineTo(...at(0.12, 0.95));
    outline.lineTo(...at(0.2, sawAt.radius));
    outline.lineTo(...at(0.5, 0.93));
    outline.lineTo(...at(0.86, 0.82));
    outline.lineTo(...at(1, 0.82));
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const hole = new Path();
    hole.absarc(
      Math.cos(angle) * 0.56,
      Math.sin(angle) * 0.56,
      0.11,
      0,
      Math.PI * 2,
      true,
    );
    outline.holes.push(hole);
  }
  const disc = new ExtrudeGeometry(outline, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 1,
    curveSegments: 10,
  });
  disc.translate(0, 0, -0.025);
  disc.rotateY(Math.PI / 2);
  const saw = new Group();
  saw.position.set(0.07, sawAt.y, sawAt.z);
  add(saw, disc, blade).name = "blade";
  add(
    saw,
    join([
      drum(0.3, 0.16),
      drum(0.09, 0.8),
      ...Array.from({ length: 6 }, (_, i) => {
        const angle = ((i + 0.5) / 6) * Math.PI * 2;
        return drum(0.04, 0.22, 0, 6).translate(
          0,
          Math.cos(angle) * 0.21,
          Math.sin(angle) * 0.21,
        );
      }),
    ]),
    black,
  );
  body.add(saw);

  const { tyre, rim } = wheelParts();
  const wheels = [
    [-1.06, -0.78],
    [1.06, -0.78],
    [-1.06, 0.92],
    [1.06, 0.92],
  ].map(([x, z]) => {
    const wheel = new Group();
    wheel.position.set(x, WHEEL, z);
    add(wheel, tyre, rubber);
    add(wheel, rim, paint);
    root.add(wheel);
    return wheel;
  });

  return { root, body, saw, wheels, wheelRadius: WHEEL, lamp };
}

/** The rival: a low white drum spinner on two big wheels. `saw` is its drum. */
export function buildRival(font: string): RobotModel {
  const { steel, paint, black, rubber, blade, lamp } = finishes(0xe2e0da);
  const root = new Group();
  const body = new Group();
  root.add(body);
  const drumAt = { y: 0.58, z: -1.42 };

  // Hull, with a bent white plate over it.
  add(
    body,
    join([
      cut(
        [
          [-1.2, 0.3],
          [0.95, 0.3],
          [1.0, 0.7],
          [0.5, 1.02],
          [-0.95, 1.02],
          [-1.2, 0.72],
        ],
        1.5,
      ),
      drum(0.1, 2.1).translate(0, 0.74, 0.42),
    ]),
    black,
  );
  const lid: [number, number][] = [
    [-1.0, 1.04],
    [0.52, 1.04],
    [1.06, 0.7],
    [1.14, 0.78],
    [0.57, 1.15],
    [-1.0, 1.15],
  ];
  add(
    body,
    join([
      cut(lid, 1.62),
      // Fins along the back.
      ...[-0.68, 0.68].map((x) =>
        cut(
          [
            [-1.15, 1.12],
            [0.3, 1.12],
            [-0.75, 1.46],
            [-1.15, 1.5],
          ],
          0.09,
          x,
        ),
      ),
    ]),
    paint,
  );
  const name = new Mesh(
    new PlaneGeometry(1.2, 0.34),
    new MeshBasicMaterial({
      map: plate(font, "SYNTAX ERROR"),
      transparent: true,
    }),
  );
  name.rotation.set(-Math.PI / 2, 0, 0);
  name.position.set(0, 1.182, 0.1);
  body.add(name);

  // Arms that hold the drum, spikes at the back.
  const arm: [number, number][] = [
    [0.55, 0.36],
    [1.6, 0.36],
    [1.72, 0.58],
    [1.6, 0.82],
    [0.9, 0.98],
    [0.55, 0.92],
  ];
  add(
    body,
    join([
      cut(arm, 0.13, -0.98),
      cut(arm, 0.13, 0.98),
      ...[-0.54, -0.18, 0.18, 0.54].map((x) =>
        new ConeGeometry(0.09, 0.42, 6)
          .rotateX(Math.PI / 2)
          .translate(x, 0.52, 1.4),
      ),
      ...[-0.62, 0.62].flatMap((x) =>
        [-0.42, 0.72].map((z) => bolt(x * 0.92, 1.19, z)),
      ),
    ]),
    steel,
  );
  add(
    body,
    join(
      [-0.44, 0.44].map((x) =>
        new BoxGeometry(0.36, 0.1, 0.07).rotateX(-0.6).translate(x, 1.0, -0.86),
      ),
    ),
    lamp,
  );

  const saw = new Group();
  saw.position.set(0, drumAt.y, drumAt.z);
  add(saw, join([drum(0.34, 1.76), drum(0.12, 2.16)]), black);
  add(
    saw,
    join(
      Array.from({ length: 15 }, (_, i) =>
        new BoxGeometry(0.24, 0.26, 0.17)
          .translate(((i % 5) - 2) * 0.34, 0.4, 0)
          .rotateX((Math.floor(i / 5) / 3 + (i % 5) * 0.07) * Math.PI * 2),
      ),
    ),
    blade,
  );
  body.add(saw);

  const { tyre, rim } = wheelParts();
  const radius = 0.74;
  const wheels = [-1.02, 1.02].map((x) => {
    const wheel = new Group();
    wheel.position.set(x, radius, 0.42);
    wheel.scale.set(0.8, radius / WHEEL, radius / WHEEL);
    add(wheel, tyre, rubber);
    add(wheel, rim, paint);
    root.add(wheel);
    return wheel;
  });
  return { root, body, saw, wheels, wheelRadius: radius, lamp };
}
