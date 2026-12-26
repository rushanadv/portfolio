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

export interface Sculpture {
  root: Group;
  /** Its own life. `power` is 0 to 1. */
  tick?: (time: number, delta: number, power: number, kick: number) => void;
}

/** One foundry for all of them: chrome, a little satin and black, and one marigold part each. */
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
    color: 0xffa200,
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
  const lamp = new MeshBasicMaterial({ color: 0xffb400 });
  /** Lacquer, as thick and glossy as on a toy. */
  const lacquer = (color: number) =>
    new MeshPhysicalMaterial({
      color,
      envMapIntensity: 0.5,
      roughness: 0.34,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    });
  return {
    enamel,
    chrome,
    satin,
    black,
    red,
    glass,
    lamp,
    cobalt: lacquer(0x2446ff),
    coral: lacquer(0xff4a2a),
    mint: lacquer(0x14c39a),
    violet: lacquer(0x7448ff),
    lilac: lacquer(0xb9a2ff),
    green: lacquer(0x22a64a),
    pink: lacquer(0xff3f8e),
    slate: lacquer(0x56627a),
    straw: lacquer(0xffd25e),
    cream: lacquer(0xf4eee0),
    rubber: new MeshPhysicalMaterial({ color: 0x17191f, roughness: 0.62 }),
  };
}
export type Metals = ReturnType<typeof mixMetals>;

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export const mesh = (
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
