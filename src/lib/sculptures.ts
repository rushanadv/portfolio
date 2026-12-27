import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  Box3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { many, mesh, type Metals, type Sculpture } from "./parts";
import { arm, follower } from "./bots";
import { lay } from "./finish";
import { models } from "./models";

export { mixMetals } from "./parts";

/** A year: 53 weeks deep, seven days across, each day as tall as its commits. */
function year({ enamel, azure, black }: Metals, counts: number[]): Sculpture {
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
  const top = new Mesh(bar, azure);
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
  { satin, azure, chrome, matte }: Metals,
  font: string,
): Promise<Sculpture> {
  const { buildRobot } = await import("./robotModel");
  const model = buildRobot(font);
  model.root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { material } = part;
    if (!(material instanceof MeshStandardMaterial)) return;
    if (material.color.getHex() === 0x2a5ae0) part.material = azure;
    else if (part.name === "wedge") {
      part.material = matte;
      part.userData.pour = 0.09;
    } else if (part.name === "blade") part.material = chrome;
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
  // The sleeve runs out of the picture.
  vaani: 0.86,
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
  let middle = new Vector3();
  if (!size) {
    const box = new Box3().setFromObject(made.root);
    const wide = box.getSize(new Vector3());
    middle = box.getCenter(new Vector3());
    made.root.position.sub(middle);
    size = 2 / Math.max(wide.x, wide.y, wide.z);
  }
  lay(made.root, middle, size);
  return { root: holder, size, tick: made.tick };
}
