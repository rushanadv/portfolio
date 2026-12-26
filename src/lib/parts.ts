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

/** One foundry for all of them: steel, black, white and four shades of blue. */
export function mixMetals() {
  const chrome = new MeshPhysicalMaterial({
    color: 0xf4f5f7,
    metalness: 1,
    roughness: 0.06,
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
  const lamp = new MeshBasicMaterial({ color: 0xdfe9ff });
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
    glass,
    lamp,
    white: lacquer(0xf1f4f9),
    ice: lacquer(0xa3bbe8),
    azure: lacquer(0x2a5ae0),
    ocean: lacquer(0x15348a),
    slate: lacquer(0x4d5b78),
    // Close to the midnight of the page.
    midnight: new MeshPhysicalMaterial({
      color: 0x101c40,
      envMapIntensity: 0.22,
      roughness: 0.4,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    }),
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
