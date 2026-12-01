"use client";

import { portraitTransition } from "@/lib/portraitTransition";

import { playSound } from "@/lib/audio";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BallCollider,
  CuboidCollider,
  Physics,
  RigidBody,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import {
  CanvasTexture,
  Color,
  LinearFilter,
  MathUtils,
  MeshBasicMaterial,
  Plane,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
} from "three";
import { site, type StackItem } from "@/content/site";
import { stackSignal } from "@/lib/stackSignal";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import type { AsciiProjectSignal } from "./AsciiEffect";

const WIDTH = 6.4;
const HEIGHT = 4;
const BLOCK = 0.86;
const FLOOR = -HEIGHT / 2 + 0.1;
const initial = (index: number) => ({
  x: ((index % 4) - 1.5) * 1.4 + (index % 2 ? 0.12 : -0.12),
  y: 1.48 + Math.floor(index / 4) * 0.97 + (index % 4) * 0.19,
  z: 0,
});
const zero = { x: 0, y: 0, z: 0 };

function blockMaterial(item: StackItem, clip: Plane[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#101010";
  paint.fillRect(0, 0, 256, 256);
  paint.strokeStyle = "#d0d0d0";
  paint.lineWidth = 6;
  paint.strokeRect(13, 13, 230, 230);
  paint.fillStyle = "#808080";
  paint.font = "600 18px monospace";
  paint.fillText("+------------------+", 20, 43);
  paint.fillText("+------------------+", 20, 229);
  paint.fillStyle = "#fff";
  paint.textAlign = "center";
  paint.font = "700 74px monospace";
  paint.fillText(item.mark ?? item.name.slice(0, 3), 128, 132, 210);
  paint.font = "700 35px monospace";
  paint.fillText(item.name, 128, 189, 205);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  return new MeshBasicMaterial({
    map,
    clippingPlanes: clip,
    toneMapped: false,
  });
}

function Playground({
  active,
  display,
}: {
  active: boolean;
  display: AsciiProjectSignal;
}) {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const visuals = useRef<(Mesh | null)[]>([]);
  const sphere = useRef<RapierRigidBody>(null);
  const group = useRef<Group>(null);
  const held = useRef<number | null>(null);
  const wasDown = useRef(false);
  const cursorWasInside = useRef(false);
  const pointerWasInside = useRef(false);
  const lastPulse = useRef(0);
  const visited = useRef(false);
  const { world, rapier } = useRapier();
  const gl = useThree((state) => state.gl);
  const theme = useSiteStore((state) => state.theme);
  const colors = useMemo(() => ({ base: new Color(), glow: new Color() }), []);
  const motion = useMemo(
    () => ({
      target: new Vector3(),
      last: new Vector3(),
      speed: new Vector3(),
      delta: new Vector3(),
      ndc: new Vector2(),
      ray: new Raycaster(),
    }),
    [],
  );
  const clip = useMemo(
    () => [
      new Plane(new Vector3(1, 0, 0)),
      new Plane(new Vector3(-1, 0, 0)),
      new Plane(new Vector3(0, 1, 0)),
      new Plane(new Vector3(0, -1, 0)),
    ],
    [],
  );
  const materials = useMemo(
    () => site.stack.map((item) => blockMaterial(item, clip)),
    [clip],
  );

  useEffect(
    () => () =>
      materials.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      }),
    [materials],
  );
  useEffect(() => {
    const original = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    return () => {
      gl.localClippingEnabled = original;
    };
  }, [gl]);

  const arena = useMemo(
    () => document.querySelector<HTMLElement>(".stack-arena"),
    [],
  );
  useEffect(() => {
    if (!arena) return;
    arena.dataset.physics = "ready";
    return () => {
      delete arena.dataset.physics;
      delete arena.dataset.dragging;
    };
  }, [arena]);
  useEffect(() => {
    if (!active) {
      stackSignal.down = false;
      stackSignal.inside = false;
      if (held.current !== null)
        bodies.current[held.current]?.setBodyType(
          rapier.RigidBodyType.Dynamic,
          true,
        );
      held.current = null;
      wasDown.current = false;
      cursorWasInside.current = false;
      if (arena) delete arena.dataset.dragging;
      return;
    }
    if (visited.current && !stackSignal.usesTilt) {
      bodies.current.forEach((body, index) => {
        body?.setTranslation(initial(index), true);
        body?.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        body?.setLinvel(zero, true);
        body?.setAngvel({ x: 0.8, y: 1.1, z: index % 2 ? 0.45 : -0.46 }, true);
      });
    }
    visited.current = true;
  }, [active, arena, rapier]);

  useFrame(({ camera, size, viewport }, dt) => {
    const root = group.current;
    if (!root || !arena || !active) return;
    const rect = arena.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const step = Math.max(0.006, Math.min(0.07, dt));
    const scale = Math.min(
      (rect.width * viewport.width) / size.width / WIDTH,
      (rect.height * viewport.height) / size.height / HEIGHT,
    );
    root.position.set(
      ((rect.x + rect.width / 2) / size.width - 0.5) * viewport.width,
      (0.5 - (rect.y + rect.height / 2) / size.height) * viewport.height,
      0,
    );
    root.scale.setScalar(scale);
    clip[0].constant = -root.position.x + (WIDTH * scale) / 2;
    clip[1].constant = root.position.x + (WIDTH * scale) / 2;
    clip[2].constant = -root.position.y + (HEIGHT * scale) / 2;
    clip[3].constant = root.position.y + (HEIGHT * scale) / 2;

    display.frame.set(
      rect.left / size.width,
      1 - rect.bottom / size.height,
      rect.width / size.width,
      rect.height / size.height,
    );
    display.reveal = 0.64;
    display.cellSize = size.width < 760 ? 5.7 : 6.3;
    world.gravity.x = stackSignal.usesTilt ? stackSignal.tilt * 9.2 : 0;
    const inside = stackSignal.inside && !stackSignal.usesTilt;
    const up = !stackSignal.down || !inside;
    const centerX = rect.x + rect.width / 2;
    const centerY = rect.y + rect.height / 2;
    motion.target.set(
      MathUtils.clamp(
        ((stackSignal.pointerX - centerX) * viewport.width) /
          size.width /
          scale,
        -WIDTH / 2 + 0.43,
        WIDTH / 2 - 0.43,
      ),
      MathUtils.clamp(
        ((centerY - stackSignal.pointerY) * viewport.height) /
          size.height /
          scale,
        FLOOR + 0.46,
        HEIGHT / 2 - 0.43,
      ),
      0,
    );
    if (inside && pointerWasInside.current) {
      motion.delta.subVectors(motion.target, motion.last).divideScalar(step);
      motion.speed.lerp(motion.delta, 0.48).clampLength(0, 14);
    } else motion.speed.set(0, 0, 0);
    motion.last.copy(motion.target);
    pointerWasInside.current = inside;

    if (!up && !wasDown.current) {
      root.updateMatrixWorld(true);
      motion.ndc.set(
        (stackSignal.pointerX / size.width) * 2 - 1,
        1 - (stackSignal.pointerY / size.height) * 2,
      );
      motion.ray.setFromCamera(motion.ndc, camera);
      const hit = motion.ray.intersectObjects(root.children, false)[0];
      if (hit) {
        const index = hit.object.userData.index as number;
        bodies.current[index]?.setBodyType(
          rapier.RigidBodyType.KinematicPositionBased,
          true,
        );
        held.current = index;
        arena.dataset.dragging = "true";
      }
    }
    if (held.current !== null) {
      const body = bodies.current[held.current];
      if (up) {
        body?.setBodyType(rapier.RigidBodyType.Dynamic, true);
        body?.setLinvel(motion.speed, true);
        body?.setAngvel(
          { x: motion.speed.y * 0.32, y: 0.48, z: -motion.speed.x * 0.42 },
          true,
        );
        held.current = null;
        delete arena.dataset.dragging;
      } else body?.setNextKinematicTranslation(motion.target);
    }
    wasDown.current = !up;

    const pushing = inside && held.current === null && !stackSignal.down;
    if (pushing !== cursorWasInside.current) {
      sphere.current?.setEnabled(pushing);
      if (pushing) sphere.current?.setTranslation(motion.target, true);
    }
    if (pushing) sphere.current?.setNextKinematicTranslation(motion.target);
    cursorWasInside.current = pushing;

    const pulse = lastPulse.current !== stackSignal.pulse;
    lastPulse.current = stackSignal.pulse;
    colors.base.set(themes[theme].phosphor).multiplyScalar(0.72);
    colors.glow.set(themes[theme].phosphor).multiplyScalar(1.7);
    bodies.current.forEach((body, index) => {
      const mesh = visuals.current[index];
      if (!body || !mesh) return;
      if (pushing && portraitTransition.enabled) {
        const position = body.translation();
        const x = position.x - motion.target.x;
        const y = position.y - motion.target.y;
        const distance = Math.hypot(x, y);
        if (distance > 0.08 && distance < 0.92) {
          const force =
            ((0.92 - distance) * Math.min(dt, 0.033) * 9) / distance;
          body.applyImpulse({ x: x * force, y: y * force, z: 0 }, true);
        }
      }
      const item = site.stack[index];
      if (
        pulse &&
        item.category === stackSignal.pulseCategory &&
        held.current !== index
      ) {
        body.applyImpulse({ x: index % 2 ? 0.32 : -0.32, y: 3.3, z: 0 }, true);
        body.applyTorqueImpulse(
          { x: 0.13, y: 0.2, z: index % 2 ? 0.28 : -0.28 },
          true,
        );
      }
      const p = body.translation();
      const q = body.rotation();
      mesh.position.set(p.x, p.y, p.z);
      mesh.quaternion.set(q.x, q.y, q.z, q.w);
      const highlighted =
        item.category === stackSignal.category || index === held.current;
      materials[index].color.lerp(
        highlighted ? colors.glow : colors.base,
        1 - Math.exp(-12 * step),
      );
    });
  });

  return (
    <>
      {site.stack.map((item, index) => {
        const spawn = initial(index);
        return (
          <RigidBody
            key={item.name}
            ref={(node) => {
              bodies.current[index] = node;
            }}
            colliders={false}
            position={[spawn.x, spawn.y, spawn.z]}
            rotation={[0.15, index * 0.24, index * 0.28]}
            enabledTranslations={[true, true, false]}
            linearDamping={0.22}
            angularDamping={0.35}
            ccd
          >
            <CuboidCollider
              args={[BLOCK / 2, BLOCK / 2, BLOCK / 2]}
              restitution={0.26}
              friction={0.84}
            />
          </RigidBody>
        );
      })}
      <CuboidCollider
        args={[WIDTH / 2, 0.18, 2]}
        position={[0, FLOOR - 0.18, 0]}
        friction={0.92}
        onCollisionEnter={({ other }) => {
          const speed = other.rigidBody?.linvel().y ?? 0;
          if (active && Math.abs(speed) >= 1.3) playSound("stack-thud");
        }}
      />
      <CuboidCollider
        args={[0.18, 4, 2]}
        position={[-WIDTH / 2 - 0.18, 0, 0]}
      />
      <CuboidCollider args={[0.18, 4, 2]} position={[WIDTH / 2 + 0.18, 0, 0]} />
      <RigidBody
        ref={sphere}
        type="kinematicPosition"
        colliders={false}
        position={[0, -30, 0]}
      >
        <BallCollider args={[0.27]} restitution={0.25} />
      </RigidBody>
      <group ref={group} visible={active}>
        {site.stack.map((item, index) => (
          <mesh
            key={item.name}
            ref={(node) => {
              visuals.current[index] = node;
            }}
            userData={{ index }}
            material={materials[index]}
          >
            <boxGeometry args={[BLOCK, BLOCK, BLOCK]} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function StackPhysics({
  active,
  display,
}: {
  active: boolean;
  display: AsciiProjectSignal;
}) {
  return (
    <Physics
      gravity={[0, -9.6, 0]}
      paused={!active}
      colliders={false}
      timeStep={1 / 60}
    >
      <Playground active={active} display={display} />
    </Physics>
  );
}
