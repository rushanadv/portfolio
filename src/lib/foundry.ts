import {
  Color,
  DirectionalLight,
  type Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  Scene,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Pose } from "@/content/scenes";
import type { Sculpture } from "./parts";
import { mixMetals, sculpt } from "./sculptures";
import { lightStudio } from "./studio";

interface Cast {
  world: Scene;
  body: { root: Group; size: number; tick?: Sculpture["tick"] };
  light: WebGLRenderTarget;
}

/** How one object stands this frame. */
export interface Stand {
  pose: Pose;
  /** Turns around the upright axis, the axis across, and the line of sight. */
  yaw: number;
  tip: number;
  power: number;
  kick: number;
}

/**
 * Where the sculptures are made and photographed. Each has a studio of its own,
 * lit by the product it stands for.
 */
export function openFoundry(
  renderer: WebGLRenderer,
  options: {
    counts: number[];
    font: string;
    small: boolean;
  },
) {
  const metals = mixMetals();
  const camera = new PerspectiveCamera(28, 1, 0.1, 40);
  camera.position.z = 1 / Math.tan((14 * Math.PI) / 180);
  const target = () =>
    new WebGLRenderTarget(4, 4, {
      type: HalfFloatType,
      samples: options.small ? 2 : 4,
      // The small copies are its shadow on the wall, and its glow.
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    });
  const shots = { A: target(), B: target() };
  const done = new Map<string, Cast>();
  const begun = new Map<string, Promise<void>>();
  let closed = false;

  const cast = (shape: string, screen: Texture | null, dark: boolean) => {
    const ready = begun.get(shape);
    if (ready) return ready;
    const work = (async () => {
      const body = await sculpt(shape, metals, options);
      if (closed || !body) return;
      const world = new Scene();
      world.add(body.root);
      const light = lightStudio(renderer, screen, dark);
      world.environment = light.texture;
      const key = new DirectionalLight(0xffffff, 2.2);
      key.position.set(-3, 5, 6);
      const rim = new DirectionalLight(new Color(0.3, 0.52, 1), 1.6);
      rim.position.set(5, 1.5, -5);
      world.add(key, rim);
      await renderer.compileAsync(world, camera).catch(() => {});
      if (closed) light.dispose();
      else done.set(shape, { world, body, light });
    })();
    begun.set(shape, work);
    return work;
  };

  return {
    textures: { A: shots.A.texture, B: shots.B.texture },
    cast,
    ready: (shape: string) => done.has(shape),
    size(width: number, height: number) {
      shots.A.setSize(width, height);
      shots.B.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    draw(
      side: "A" | "B",
      shape: string,
      time: number,
      delta: number,
      { pose, yaw, tip, power, kick }: Stand,
    ) {
      const made = done.get(shape);
      if (!made) return false;
      const { root, tick } = made.body;
      root.position.set(pose.x * camera.aspect, pose.y, 0);
      root.scale.setScalar(pose.s * made.body.size);
      root.rotation.set(tip, yaw, pose.r ?? 0, "ZXY");
      tick?.(time, delta, power, kick);
      renderer.setRenderTarget(shots[side]);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(made.world, camera);
      return true;
    },
    close() {
      closed = true;
      for (const { world, light } of done.values()) {
        world.traverse(
          (part) => part instanceof Mesh && part.geometry.dispose(),
        );
        light.dispose();
      }
      for (const metal of Object.values(metals)) metal.dispose();
      shots.A.dispose();
      shots.B.dispose();
    },
  };
}
