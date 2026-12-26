import {
  CapsuleGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  type MeshPhysicalMaterial,
} from "three";
import { loud, music } from "./sound";

const count = 72;
/** From the front of the circle to the back of his head. */
const colours = [0xffae00, 0xff4a2a, 0xff3f8e, 0x7448ff, 0x2446ff];

/**
 * He stands inside his music: a circle of soft bars, low in front of his chest
 * and tall behind his head. Each one follows its own part of the song.
 */
export function makeChoir(lacquer: MeshPhysicalMaterial) {
  const root = new Group();
  const paint = lacquer.clone();
  paint.color.set(0xffffff);
  // A bar grows between its ends, so they stay round.
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float tall;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.y += sign(position.y) * tall;",
      );
  };
  const shape = new CapsuleGeometry(1, 0.001, 12, 24);
  const talls = new InstancedBufferAttribute(new Float32Array(count), 1);
  shape.setAttribute("tall", talls);
  const bars = new InstancedMesh(shape, paint, count);
  bars.frustumCulled = false;
  root.add(bars);
  const heights = new Float32Array(count);
  const peaks = new Float32Array(count).fill(0.02);
  const tint = new Color();
  const next = new Color();
  for (let i = 0; i < count; i++) {
    const back =
      Math.abs((((i / count) * 2 + 1) % 2) - 1) * (colours.length - 1);
    const low = Math.min(colours.length - 2, Math.floor(back));
    tint.set(colours[low]).lerp(next.set(colours[low + 1]), back - low);
    bars.setColorAt(i, tint);
  }
  const bar = new Object3D();
  return {
    root,
    paint,
    turn(
      time: number,
      delta: number,
      reach: number,
      look: { x: number; y: number },
      kick: number,
    ) {
      const tip = Math.asin(Math.min(0.74, 0.46 / reach)) - look.y * 0.06;
      root.rotation.set(tip, 0, 0.05 * look.x);
      for (let i = 0; i < count; i++) {
        // 0 at the front, 1 at the back, the same on both sides.
        const back = Math.abs((((i / count) * 2 + 1) % 2) - 1);
        const a = (i / count) * Math.PI * 2 + Math.PI / 2;
        const calm =
          0.32 +
          0.22 * Math.sin(back * 9 - time * 1.7) +
          0.14 * Math.sin(back * 21 + time * 1.1);
        // Against its own loudest moment, as high notes are always quieter.
        const now = loud(back);
        peaks[i] = Math.max(0.02, now, peaks[i] * (1 - delta * 0.12));
        const heard = (now / peaks[i]) ** 1.8;
        const goal = music.playing
          ? calm * 0.75 + heard * 0.85 + kick * 0.2 * (1 - back)
          : calm;
        heights[i] +=
          (goal - heights[i]) *
          (1 - Math.exp(-(goal > heights[i] ? 22 : 7) * delta));
        const tall = reach * (0.025 + heights[i] * (0.08 + 0.4 * back ** 1.2));
        const wide = reach * 0.0275;
        bar.position.set(
          Math.cos(a) * reach,
          back * tall * 0.6,
          Math.sin(a) * reach,
        );
        bar.scale.setScalar(wide);
        talls.setX(i, Math.max(0, tall / wide - 1));
        bar.updateMatrix();
        bars.setMatrixAt(i, bar.matrix);
      }
      bars.instanceMatrix.needsUpdate = talls.needsUpdate = true;
    },
  };
}
