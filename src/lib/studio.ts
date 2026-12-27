import {
  BackSide,
  BufferAttribute,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from "three";

/**
 * The photo studio that chrome sees: black walls, long lamps and, when there is
 * one, the real product on a screen beside the camera. So the work itself is
 * what gives each sculpture its colour.
 */
export function lightStudio(
  renderer: WebGLRenderer,
  screen: Texture | null,
  dark: boolean,
) {
  const room = new Scene();
  const owned: { dispose(): void }[] = [];
  const plane = new PlaneGeometry(1, 1);
  const lamp = (
    light: number,
    x: number,
    y: number,
    z: number,
    wide: number,
    high: number,
    map?: Texture | null,
    tint = 1,
  ) => {
    const material = new MeshBasicMaterial({
      color: new Color(light * tint * tint, light * tint, light),
      map: map ?? null,
      side: DoubleSide,
    });
    // The work lights the sculpture, but in the blue of this page.
    if (map)
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          diffuseColor.rgb = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(0.88, 0.95, 1.08);`,
        );
      };
    owned.push(material);
    const mesh = new Mesh(plane, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(wide, high, 1);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  // The room grows lighter towards its ceiling, and there is a dark line where the floor begins.
  const shell = new SphereGeometry(18, 32, 48);
  const place = shell.getAttribute("position");
  const shade = new Float32Array(place.count * 3);
  for (let i = 0; i < place.count; i++) {
    const y = place.getY(i) / 18;
    const light =
      y > 0 ? 0.06 + 0.8 * Math.min(1, y * 1.5) ** 1.3 : 0.02 + 0.3 * -y;
    shade.fill(light * (dark ? 0.05 : 0.16), i * 3, i * 3 + 3);
  }
  shell.setAttribute("color", new BufferAttribute(shade, 3));
  const wall = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  owned.push(wall, plane, shell);
  room.add(new Mesh(shell, wall));
  // Above, a long softbox. Left and right, tall strips. Behind, a rim.
  lamp(7, 0, 9, 1, 11, 4.5);
  lamp(9, -9, 1.5, 2.5, 1.5, 12);
  lamp(5, 9.5, 2, 0.5, 1.1, 11);
  lamp(3.2, 5, 1, -9, 5, 9);
  lamp(2.4, -6, -1, -8.5, 2, 9);
  lamp(0.5, 0, -8, 3, 14, 5);
  if (screen) {
    lamp(2.6, -3.2, 0.4, 8.6, 12.5, 7.8, screen);
    lamp(2.6, 7.8, -0.2, 5.4, 10, 6.4, screen);
    lamp(2.2, -9.4, -1.6, 2.2, 9, 5.6, screen);
  } else {
    lamp(1.4, -4, 2.5, 8.5, 5, 3);
    lamp(0.5, 6, -1, 7, 4, 5);
  }
  // Black cloths, which draw the dark lines that make steel look like steel.
  if (!dark)
    for (const [x, y, wide, high] of [
      [-11, -5, 5, 6],
      [3, 6, 9, 1.6],
      [11, 3, 3, 12],
      [-2, -9, 16, 2.5],
    ])
      lamp(0.004, x, y, 7, wide, high);
  // One blue lamp behind, for the edge.
  lamp(5, 8, -2.5, -5, 1.2, 9, null, 0.55);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.004);
  generator.dispose();
  for (const thing of owned) thing.dispose();
  return target;
}
