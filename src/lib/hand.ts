import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
} from "three";
import { mesh, turned, type Metals, type Sculpture } from "./parts";

/**
 * A real hand, in black and white like the portrait, whose fingers move one after another. "Rigged hand" by Elena FF,
 * CC BY-SA 4.0: posed and packed for this page. See public/model/README.md.
 */
export async function hand({ azure, knit }: Metals): Promise<Sculpture> {
  const loader = new TextureLoader();
  const [data, skin, rough] = await Promise.all([
    fetch("/model/hand.bin").then((r) => {
      if (!r.ok) throw new Error("No hand");
      return new Response(
        r.body!.pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer();
    }),
    loader.loadAsync("/model/hand-skin.webp"),
    loader.loadAsync("/model/hand-rough.webp"),
  ]);
  skin.colorSpace = SRGBColorSpace;
  for (const map of [skin, rough]) {
    map.flipY = false;
    map.anisotropy = 4;
  }
  const [points, corners, fingers] = new Uint32Array(data, 0, 3);
  let at = 12;
  const take = <T extends { byteLength: number }>(
    Kind: new (data: ArrayBuffer, at: number, count: number) => T,
    count: number,
  ) => {
    const part = new Kind(data, at, count);
    at += Math.ceil(part.byteLength / 4) * 4;
    return part;
  };
  const places = () =>
    new BufferAttribute(
      Float32Array.from(take(Int16Array, points * 3), (n) => n / 16000),
      3,
    );
  const turns = (k: number) =>
    new BufferAttribute(
      Float32Array.from(take(Int8Array, points * 3), (n) => (n / 127) * k),
      3,
    );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", places());
  geometry.setAttribute("normal", turns(1));
  geometry.setAttribute(
    "uv",
    new BufferAttribute(take(Uint16Array, points * 2), 2, true),
  );
  geometry.setIndex(new BufferAttribute(take(Uint16Array, corners), 1));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes = { position: [], normal: [] };
  for (let i = 0; i < fingers; i++) {
    geometry.morphAttributes.position!.push(places());
    geometry.morphAttributes.normal!.push(turns(2));
  }
  const flesh = new MeshPhysicalMaterial({
    map: skin,
    color: 0xb9b6b3,
    roughnessMap: rough,
    roughness: 0.72,
    bumpMap: skin,
    bumpScale: 1.6,
    envMapIntensity: 0.42,
    sheen: 0.2,
    sheenRoughness: 0.5,
    sheenColor: 0xffffff,
  });
  const root = new Group();
  const body = new Mesh(geometry, flesh);
  root.add(body);
  // The sleeve of the black shirt he wears in his portrait.
  const sleeve = new Group();
  sleeve.position.set(-0.25, -0.98, 0.005);
  sleeve.scale.z = 0.76;
  root.add(sleeve);
  mesh(
    sleeve,
    turned([
      [0, -0.55],
      [0.415, -0.55],
      [0.42, -0.3],
      [0.41, -0.12],
      [0.395, -0.02],
      [0.405, 0.04],
      [0.413, 0.13],
      [0.39, 0.16],
      [0.335, 0.14],
    ]),
    knit,
  );
  // One blue thread at its hem.
  mesh(
    sleeve,
    new TorusGeometry(0.41, 0.011, 12, 120),
    azure,
    0,
    0.075,
  ).rotation.x = Math.PI / 2;
  return {
    root,
    tick(time) {
      root.rotation.z = Math.sin(time * 0.8) * 0.02;
      // From the little finger to the thumb, then a rest.
      for (let i = 0; i < fingers; i++)
        body.morphTargetInfluences![i] =
          0.08 +
          0.92 *
            Math.max(0, Math.sin(time * 1.1 + i * 0.55)) ** 3 *
            (i ? 1 : 0.7);
    },
  };
}
