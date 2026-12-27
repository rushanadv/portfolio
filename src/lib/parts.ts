import {
  BufferGeometry,
  CatmullRomCurve3,
  Group,
  InstancedMesh,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { forged } from "./finish";

export interface Sculpture {
  root: Group;
  /** Its own life. `power` is 0 to 1. */
  tick?: (time: number, delta: number, power: number, kick: number) => void;
}

/** One foundry for all of them: steel, black, white and four shades of blue. */
export function mixMetals() {
  const chrome = new MeshPhysicalMaterial({
    color: 0xaeb6c2,
    metalness: 1,
    roughness: 0.14,
  });
  const satin = new MeshPhysicalMaterial({
    color: 0x737b88,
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
    color: 0x8f9bb0,
    metalness: 1,
    roughness: 0.3,
  });
  const lamp = new MeshBasicMaterial({ color: 0xdfe9ff });
  const carbon = forged();
  // Large flat faces are mirrors, so theirs is not polished.
  const matte = carbon.clone();
  matte.roughness = 0.8;
  matte.metalness = 0.2;
  matte.clearcoat = 0.12;
  // The same, with nothing left bare.
  const paint = carbon.clone();
  paint.userData.pour = 4;
  // The blue mirror of the helmet's visor.
  const visor = new MeshPhysicalMaterial({
    color: 0x2456c8,
    metalness: 1,
    roughness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  return {
    carbon,
    matte,
    enamel,
    chrome,
    satin,
    black,
    glass,
    lamp,
    white: carbon,
    ice: visor,
    azure: paint,
    ocean: new MeshPhysicalMaterial({
      color: 0x14327e,
      metalness: 1,
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
    }),
    slate: satin,
    midnight: carbon,
    knit: new MeshPhysicalMaterial({
      color: 0x0c0d11,
      roughness: 0.95,
      envMapIntensity: 0.4,
    }),
    rubber: new MeshPhysicalMaterial({ color: 0x17191f, roughness: 0.62 }),
  };
}
export type Metals = ReturnType<typeof mixMetals>;

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export const mesh = (
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material | Material[],
  x = 0,
  y = 0,
  z = 0,
) => {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
};
/** A smooth profile through a few points, for turned parts. */
export const turned = (points: number[][], sides = 96, steps = 90) =>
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
export const tube = (
  points: Vector3[],
  radius: number,
  steps = 64,
  sides = 16,
) => new TubeGeometry(new CatmullRomCurve3(points), steps, radius, sides);
/** Many copies of one part. */
export const many = (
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
