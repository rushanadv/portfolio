import { heroFaceMotion } from "@/lib/heroFaceMotion";
import { destructSignal } from "@/lib/selfDestruct";
import { portraitTransition } from "@/lib/portraitTransition";
import { SelectCutPaste } from "./SelectCutPaste";
import { cutAt } from "@/lib/selectCutPaste";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  MathUtils,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from "three";
import { site } from "@/content/site";
import type { AvatarAsset } from "@/lib/avatarAssets";
import { heroSignal } from "@/lib/heroSignal";
import { terminalSignal } from "@/lib/terminalSignal";
import { workSignal } from "@/lib/workSignal";
import { scrollSignal } from "@/lib/lenis";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { createBustHead } from "./BustGeometry";
import type { LoadedAvatar } from "./AvatarAssetLoader";
import { PortraitMesh, portraitPoint } from "./PortraitMesh";

export interface AvatarEyes {
  left: Vector2;
  right: Vector2;
  scramble: number;
  wink: number;
}

const defaultEyes: [number, number, number][] = [
  [-0.3, 0.44, 0.51],
  [0.3, 0.44, 0.51],
];

function PlaceholderBust() {
  const head = useMemo(createBustHead, []);
  useEffect(() => () => head.dispose(), [head]);
  const skin = "#858b99";
  return (
    <group>
      <mesh geometry={head}>
        <meshStandardMaterial color={skin} roughness={0.52} metalness={0.15} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.72, 0.19, -0.015]}
          scale={[0.164, 0.27, 0.113]}
          rotation={[0, 0, -side * 0.17]}
        >
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color="#69717c" roughness={0.67} />
        </mesh>
      ))}
      <mesh position={[0, -1.12, -0.19]} scale={[0.46, 0.52, 0.43]}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial color="#687280" roughness={0.58} />
      </mesh>
      <mesh position={[0, -1.48, -0.23]} scale={[1.13, 0.37, 0.63]}>
        <sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, 1.57]} />
        <meshStandardMaterial color="#414c5c" roughness={0.6} />
      </mesh>
      <mesh position={[0, -1.45, -0.23]} scale={[1.12, 1, 0.64]}>
        <cylinderGeometry args={[1, 0.83, 0.13, 48]} />
        <meshStandardMaterial color="#647388" roughness={0.46} />
      </mesh>
    </group>
  );
}

function portraitEyes(
  asset: Extract<LoadedAvatar, { kind: "portrait" }>,
): [number, number, number][] {
  const eyeUv = site.avatar.eyeUv;
  if (!eyeUv || !asset.depth) return [];
  return eyeUv.map(([u, v]) => {
    const [x, y, z] = portraitPoint(u, v, asset.sampleDepth?.(u, v) ?? 0.7);
    return [x, y, z + 0.035] as [number, number, number];
  });
}

/** Critically-damped-ish spring: slight overshoot, then settles. */
function spring(
  state: { value: number; velocity: number },
  target: number,
  dt: number,
  stiffness = 46,
  damping = 9,
) {
  const step = Math.min(dt, 1 / 30);
  state.velocity += (target - state.value) * stiffness * step;
  state.velocity *= Math.exp(-damping * step);
  state.value += state.velocity * step;
  return state.value;
}

export function AvatarBust({
  assets,
  eyes,
  onLoaded,
  lightTier,
}: {
  assets: AvatarAsset[];
  lightTier: boolean;
  eyes: AvatarEyes;
  onLoaded: (fallback: boolean) => void;
}) {
  const [asset, setAsset] = useState<LoadedAvatar | null>(null);
  const root = useRef<Group>(null);
  const bust = useRef<Group>(null);
  const lenses = useRef<(Mesh | null)[]>([]);
  const light = useRef<import("three").DirectionalLight>(null);
  const theme = useSiteStore((state) => state.theme);
  const pointerInside = useRef(false);
  const look = useMemo(() => new Vector2(), []);
  const gaze = useMemo(() => new Vector2(), []);
  const projected = useMemo(() => new Vector3(), []);
  const motion = useMemo(
    () => ({
      yaw: { value: 0, velocity: 0 },
      pitch: { value: 0, velocity: 0 },
      lastMove: -10,
      idle: 0,
    }),
    [],
  );
  const isPortrait = asset?.kind === "portrait";
  const anchors: [number, number, number][] =
    site.avatar.eyeAnchors ??
    (asset?.kind === "portrait"
      ? portraitEyes(asset)
      : asset?.kind === "glb"
        ? [
            [-0.28, 0.42, 0.79],
            [0.28, 0.42, 0.79],
          ]
        : defaultEyes);

  useEffect(() => {
    if (!assets.length) {
      onLoaded(false);
      return;
    }
    let active = true;
    const timeout = window.setTimeout(() => onLoaded(true), 7000);
    let dispose: (() => void) | undefined;
    void (async () => {
      try {
        const loader = await import("./AvatarAssetLoader");
        for (const candidate of assets) {
          if (!active) return;
          try {
            const loaded = await loader.loadAvatar(candidate);
            if (!active) {
              loader.disposeAvatar(loaded);
              return;
            }
            dispose = () => loader.disposeAvatar(loaded);
            setAsset(loaded);
            onLoaded(false);
            return;
          } catch {
            // Try the depth pair if a custom GLB could not load.
          }
        }
      } finally {
        window.clearTimeout(timeout);
        if (active && !dispose) onLoaded(true);
      }
    })().catch(() => {});
    return () => {
      active = false;
      window.clearTimeout(timeout);
      dispose?.();
    };
  }, [assets, onLoaded]);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerInside.current = true;
      look.set(
        (event.clientX / innerWidth) * 2 - 1,
        1 - (event.clientY / innerHeight) * 2,
      );
      motion.lastMove = performance.now() / 1000;
    };
    const center = () => {
      pointerInside.current = false;
      look.set(0, 0);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", center);
    document.documentElement.addEventListener("pointerleave", center);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", center);
      document.documentElement.removeEventListener("pointerleave", center);
    };
  }, [look, motion]);

  const liveMotion = useRef({
    time: 0,
    nextGlance: 0,
    glanceAt: -10,
    direction: 1,
  });

  useFrame(({ camera, clock, size, viewport }, dt) => {
    if (!root.current || !bust.current || !light.current) return;
    const phase = useSiteStore.getState().introState;
    const gate = phase !== "live";
    const mobile = size.width <= 760;
    const { width, height } = viewport;
    const cinematic = portraitTransition.enabled && isPortrait;
    const p = portraitTransition.progress;
    const lock = cinematic ? MathUtils.smoothstep(p, 0.015, 0.115) : 0;
    const sectionFade = cinematic
      ? Number(p < 1)
      : (1 - MathUtils.smoothstep(scrollSignal.section, 0.6, 1.04)) *
        (1 - MathUtils.smoothstep(workSignal.tunnel, 0.05, 0.36));
    const now = performance.now() / 1000;
    const winkAge = now - terminalSignal.winkAt;
    const sizeFactor = Math.min(1.1, width * (mobile ? 0.43 : 0.24));
    // A photo portrait needs more glyphs across the face to stay recognisable.
    const portraitBoost = isPortrait ? (gate ? 1.2 : 1.08) : 1;
    const targetScale =
      sizeFactor *
      portraitBoost *
      (gate ? 1 : mobile ? 0.7 : 0.91) *
      (gate ? 1 : sectionFade);
    root.current.visible = gate || sectionFade > 0.012;
    const live = liveMotion.current;
    const config = heroFaceMotion;
    const animateFace =
      !gate &&
      !useSiteStore.getState().noFlash &&
      scrollSignal.section < 1 &&
      p < cutAt &&
      !document.hidden;
    if (animateFace) live.time += Math.min(dt, 0.05);
    const breathing = animateFace
      ? Math.sin(live.time * ((Math.PI * 2) / 5)) * 0.004
      : 0;
    if (animateFace && live.time >= live.nextGlance && motion.idle > 0.8) {
      live.glanceAt = live.time;
      live.direction = Math.random() < 0.5 ? -1 : 1;
      live.nextGlance =
        live.time +
        config.saccadeMinInterval +
        Math.random() * config.saccadeIntervalVariation;
    }
    const glance =
      animateFace && !lightTier
        ? live.direction *
          Math.max(0, 1 - Math.abs(live.time - live.glanceAt - 0.18) / 0.18)
        : 0;
    root.current.position.x = MathUtils.damp(
      root.current.position.x,
      mobile ? 0 : width * (gate ? 0.02 : 0.198),
      5,
      dt,
    );
    root.current.position.y = MathUtils.damp(
      root.current.position.y,
      mobile ? height * (gate ? 0.12 : 0.2) : 0,
      5,
      dt,
    );
    const scale = MathUtils.damp(
      root.current.scale.x,
      Math.max(0.001, targetScale * (1 + breathing)),
      7,
      dt,
    );
    root.current.scale.setScalar(scale);
    // When the cursor rests, drift into a slow idle glance so the head never freezes.
    const time = clock.elapsedTime;
    motion.idle = MathUtils.damp(
      motion.idle,
      MathUtils.smoothstep(now - motion.lastMove, 1.6, 3.2),
      2.5,
      dt,
    );
    gaze.set(
      MathUtils.lerp(
        look.x,
        Math.sin(time * 0.31) * 0.55 + Math.sin(time * 0.83) * 0.18,
        motion.idle,
      ),
      MathUtils.lerp(look.y, Math.sin(time * 0.47) * 0.3, motion.idle),
    );
    if (destructSignal.warning) gaze.set(0.45, -0.65);
    const yawRange = isPortrait ? 0.46 : 0.32;
    const pitchRange = isPortrait ? 0.22 : 0.16;
    bust.current.rotation.y = spring(
      motion.yaw,
      MathUtils.clamp(
        gaze.x * yawRange - (gate ? 0 : 0.12),
        -yawRange,
        yawRange,
      ),
      dt,
    );
    bust.current.rotation.x = spring(
      motion.pitch,
      MathUtils.clamp(-gaze.y * pitchRange, -pitchRange, pitchRange),
      dt,
    );
    bust.current.rotation.x =
      bust.current.rotation.x * (1 - lock) +
      (cinematic ? Math.sin(Math.PI * Math.min(1, p / 0.1)) * 0.13 : 0);
    bust.current.rotation.y *= 1 - lock;
    if (animateFace && cinematic && !lightTier)
      bust.current.rotation.y +=
        config.scrollYaw * Math.sin(Math.PI * MathUtils.clamp(p / cutAt, 0, 1));
    // Lean slightly into the turn and breathe.
    bust.current.rotation.z =
      -motion.yaw.velocity * 0.035 * (1 - lock) + glance * config.idleTilt;
    bust.current.position.y = animateFace
      ? Math.sin(live.time * ((Math.PI * 2) / 5)) * 0.01
      : 0;
    bust.current.position.x = gaze.x * 0.06;
    light.current.intensity = MathUtils.damp(
      light.current.intensity,
      gate ? 1.65 : 0.52,
      6,
      dt,
    );

    const t = (clock.elapsedTime + 2.5) % 4.35;
    const wink = 1 - MathUtils.smoothstep(Math.abs(winkAge - 0.37), 0.07, 0.24);
    const blink =
      winkAge < 0.85
        ? 0
        : 1 - MathUtils.smoothstep(Math.abs(t - 4), 0.024, 0.142);
    eyes.wink = root.current.visible && anchors.length ? wink : 0;
    const flare = Math.max(
      heroSignal.hover * (gate ? 1 : 0),
      lock * (1 - MathUtils.smoothstep(p, 0.14, 0.2)),
    );
    eyes.scramble =
      root.current.visible && anchors.length ? Math.max(blink, flare * 0.3) : 0;
    lenses.current.forEach((lens, index) => {
      if (!lens) return;
      lens.visible = !cinematic || p < cutAt;
      const anchor = anchors[index];
      if (anchor) {
        // Pupils glance toward the cursor a little ahead of the head.
        lens.position.set(
          anchor[0] +
            (gaze.x + glance * config.saccade) * (isPortrait ? 0.022 : 0.03),
          anchor[1] + gaze.y * (isPortrait ? 0.012 : 0.02),
          anchor[2],
        );
      }
      const closed = index === 0 ? Math.max(blink, wink) : blink;
      lens.scale.y = (1 - closed * 0.87) * (1 + flare * 0.22);
      (lens.material as MeshStandardMaterial).emissiveIntensity =
        (gate ? (isPortrait ? 1.5 : 2.35) : 0.92) * (1 - closed * 0.46) +
        flare * 3.2;
      lens.getWorldPosition(projected).project(camera);
      (index === 0 ? eyes.left : eyes.right).set(
        projected.x * 0.5 + 0.5,
        projected.y * 0.5 + 0.5,
      );
    });
  });

  return (
    <>
      <ambientLight color="#a1b4cf" intensity={0.35} />
      <directionalLight
        ref={light}
        position={[-3.7, 3.4, 4]}
        color="#c8d6eb"
        intensity={1.65}
      />
      <directionalLight
        position={[3.1, 1.7, -2.4]}
        color={themes[theme].phosphor}
        intensity={3.55}
      />
      <directionalLight
        position={[1, -2.4, 4]}
        color="#696da0"
        intensity={0.46}
      />
      <group ref={root}>
        <group ref={bust}>
          {asset?.kind === "glb" ? (
            <primitive object={asset.object} dispose={null} />
          ) : asset?.kind === "portrait" ? (
            <>
              <PortraitMesh
                asset={asset}
                look={look}
                pointerInside={pointerInside}
                handoff={() =>
                  portraitTransition.enabled
                    ? Math.max(
                        1 -
                          MathUtils.smoothstep(
                            portraitTransition.assembly,
                            0.91,
                            1,
                          ),
                        MathUtils.smoothstep(
                          portraitTransition.progress,
                          0.35,
                          0.6,
                        ),
                      )
                    : 0
                }
              />
              <SelectCutPaste asset={asset} light={lightTier} />
            </>
          ) : (
            <PlaceholderBust />
          )}
          {anchors.map((position, index) => (
            <mesh
              key={index}
              position={position}
              ref={(mesh) => {
                lenses.current[index] = mesh;
              }}
            >
              <sphereGeometry args={[isPortrait ? 0.03 : 0.056, 16, 12]} />
              <meshStandardMaterial
                color={themes[theme].phosphor}
                emissive={themes[theme].phosphor}
                emissiveIntensity={2.35}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}
