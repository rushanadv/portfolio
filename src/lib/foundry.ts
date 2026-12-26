import {
  Color,
  DirectionalLight,
  type Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Pose } from "@/content/scenes";
import { makeChoir } from "./choir";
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
  /** Where the visitor looks. */
  look: { x: number; y: number };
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
    person: Texture;
    small: boolean;
  },
) {
  const metals = mixMetals();
  const choir = makeChoir(metals.cream);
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

  // A cut-out of the person that is never drawn, but hides what is behind them.
  const card = new Mesh(
    new PlaneGeometry(2, 2),
    new MeshBasicMaterial({
      map: options.person,
      alphaTest: 0.5,
      colorWrite: false,
    }),
  );
  card.renderOrder = -1;

  const cast = (shape: string, screen: Texture | null, dark: boolean) => {
    const ready = begun.get(shape);
    if (ready) return ready;
    const work = (async () => {
      const body =
        shape === "halo"
          ? { root: choir.root, size: 1 }
          : await sculpt(shape, metals, options);
      if (closed || !body) return;
      const world = new Scene();
      world.add(body.root);
      if (shape === "halo") world.add(card);
      const light = lightStudio(renderer, screen, dark);
      world.environment = light.texture;
      const key = new DirectionalLight(0xffffff, 2.2);
      key.position.set(-3, 5, 6);
      const rim = new DirectionalLight(new Color(1, 0.62, 0.12), 1.3);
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
      { pose, yaw, tip, power, kick, look }: Stand,
    ) {
      const made = done.get(shape);
      if (!made) return false;
      const { root, tick } = made.body;
      const x = pose.x * camera.aspect;
      root.position.set(x, pose.y, 0);
      root.scale.setScalar(pose.s * made.body.size);
      if (shape === "halo") {
        card.position.set(x, pose.y, 0);
        card.scale.setScalar(pose.s);
        // As wide as the screen allows, with room for what is on it.
        const room = (camera.aspect * 0.97 - Math.abs(x)) / pose.s;
        choir.turn(time, delta, Math.min(0.88, room / 1.08), look, kick);
      } else root.rotation.set(tip, yaw, pose.r ?? 0, "ZXY");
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
      choir.paint.dispose();
      for (const metal of Object.values(metals)) metal.dispose();
      shots.A.dispose();
      shots.B.dispose();
    },
  };
}
