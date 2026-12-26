import {
  DirectionalLight,
  HalfFloatType,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Pose } from "@/content/scenes";
import { buildRobot } from "./robotModel";

/** The combat robot of the game, on the stage of the page. */
export function stageRobot(renderer: WebGLRenderer, font: string) {
  const world = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 40);
  const away = 1 / Math.tan((14 * Math.PI) / 180);
  camera.position.z = away;
  const model = buildRobot(font);
  world.add(model.root);
  const studio = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = studio.fromScene(room, 0.03);
  world.environment = environment.texture;
  world.environmentIntensity = 0.85;
  room.dispose();
  studio.dispose();
  const key = new DirectionalLight(0xfff0d8, 3.4);
  key.position.set(-3, 5, 6);
  const rim = new DirectionalLight(0xff5a20, 4);
  rim.position.set(5, 2, -5);
  world.add(key, rim);
  const target = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    samples: 4,
  });
  let spin = 0;
  let roll = 0;
  return {
    texture: target.texture,
    size(width: number, height: number) {
      target.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    draw(
      time: number,
      delta: number,
      pose: Pose,
      power: number,
      look: { x: number; y: number },
      kick: number,
    ) {
      spin += delta * 26 * power;
      roll += delta * 2.4 * power;
      model.saw.rotation.x = -spin;
      for (const wheel of model.wheels) wheel.rotation.x = -roll;
      const { root, body } = model;
      root.position.set(pose.x * camera.aspect, pose.y - pose.s * 0.22, 0);
      root.scale.setScalar(pose.s * 0.4);
      root.rotation.set(
        0.36 - look.y * 0.12,
        Math.PI + 0.62 + look.x * 0.42 + Math.sin(time * 0.4) * 0.1,
        0,
      );
      body.position.y = Math.sin(time * 47) * 0.006 * power + kick * 0.05;
      body.rotation.z = Math.sin(time * 31) * 0.003 * power;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(world, camera);
      renderer.setRenderTarget(before);
    },
    stop() {
      target.dispose();
      environment.dispose();
    },
  };
}
