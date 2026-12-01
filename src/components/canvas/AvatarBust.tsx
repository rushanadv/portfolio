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
import { scrollSignal } from "@/lib/lenis";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { createBustHead } from "./BustGeometry";
import type { LoadedAvatar } from "./AvatarAssetLoader";

export interface AvatarEyes {
  left: Vector2;
  right: Vector2;
  scramble: number;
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

function DisplacedPortrait({
  asset,
}: {
  asset: Extract<LoadedAvatar, { kind: "depth" }>;
}) {
  const aspect =
    asset.image.image.width / Math.max(1, asset.image.image.height);
  const width = Math.min(2.74, 3.12 * aspect);
  const height = width / aspect;
  return (
    <mesh>
      <planeGeometry args={[width, height, 144, 144]} />
      <meshStandardMaterial
        map={asset.image}
        displacementMap={asset.depth}
        displacementScale={0.68}
        displacementBias={-0.24}
        roughness={0.8}
        emissive="#222b3a"
        emissiveIntensity={0.28}
      />
    </mesh>
  );
}

export function AvatarBust({
  assets,
  eyes,
  onLoaded,
}: {
  assets: AvatarAsset[];
  eyes: AvatarEyes;
  onLoaded: (fallback: boolean) => void;
}) {
  const [asset, setAsset] = useState<LoadedAvatar | null>(null);
  const root = useRef<Group>(null);
  const bust = useRef<Group>(null);
  const lenses = useRef<(Mesh | null)[]>([]);
  const light = useRef<import("three").DirectionalLight>(null);
  const theme = useSiteStore((state) => state.theme);
  const look = useMemo(() => new Vector2(), []);
  const projected = useMemo(() => new Vector3(), []);
  const anchors =
    site.avatar.eyeAnchors ??
    (asset?.kind === "depth"
      ? [
          [-0.29, 0.38, 0.46],
          [0.29, 0.38, 0.46],
        ]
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
      look.set(
        (event.clientX / innerWidth) * 2 - 1,
        1 - (event.clientY / innerHeight) * 2,
      );
    };
    const center = () => look.set(0, 0);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", center);
    document.documentElement.addEventListener("pointerleave", center);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", center);
      document.documentElement.removeEventListener("pointerleave", center);
    };
  }, [look]);

  useFrame(({ camera, clock, size, viewport }, dt) => {
    if (!root.current || !bust.current || !light.current) return;
    const phase = useSiteStore.getState().introState;
    const gate = phase !== "live";
    const mobile = size.width <= 760;
    const { width, height } = viewport;
    const sectionFade =
      1 - MathUtils.smoothstep(scrollSignal.section, 0.6, 1.04);
    const sizeFactor = Math.min(1.1, width * (mobile ? 0.43 : 0.24));
    const targetScale =
      sizeFactor * (gate ? 1 : mobile ? 0.78 : 0.91) * (gate ? 1 : sectionFade);
    root.current.visible = gate || sectionFade > 0.012;
    root.current.position.x = MathUtils.damp(
      root.current.position.x,
      mobile ? 0 : width * (gate ? 0.02 : 0.198),
      5,
      dt,
    );
    root.current.position.y = MathUtils.damp(
      root.current.position.y,
      mobile ? height * (gate ? 0.12 : 0.145) : 0,
      5,
      dt,
    );
    const scale = MathUtils.damp(
      root.current.scale.x,
      Math.max(0.001, targetScale),
      7,
      dt,
    );
    root.current.scale.setScalar(scale);
    bust.current.rotation.y = MathUtils.damp(
      bust.current.rotation.y,
      MathUtils.clamp(look.x * 0.25 - (gate ? 0 : 0.12), -0.32, 0.28),
      5.8,
      dt,
    );
    bust.current.rotation.x = MathUtils.damp(
      bust.current.rotation.x,
      MathUtils.clamp(-look.y * 0.13, -0.16, 0.16),
      5.8,
      dt,
    );
    light.current.intensity = MathUtils.damp(
      light.current.intensity,
      gate ? 1.65 : 0.52,
      6,
      dt,
    );

    const t = (clock.elapsedTime + 2.5) % 4.35;
    const blink = 1 - MathUtils.smoothstep(Math.abs(t - 4), 0.024, 0.142);
    const flare = heroSignal.hover * (gate ? 1 : 0);
    eyes.scramble = root.current.visible ? Math.max(blink, flare * 0.3) : 0;
    lenses.current.forEach((lens, index) => {
      if (!lens) return;
      lens.scale.y = (1 - blink * 0.87) * (1 + flare * 0.22);
      (lens.material as MeshStandardMaterial).emissiveIntensity =
        (gate ? 2.35 : 0.92) * (1 - blink * 0.46) + flare * 3.2;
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
          ) : asset?.kind === "depth" ? (
            <DisplacedPortrait asset={asset} />
          ) : (
            <PlaceholderBust />
          )}
          {anchors.map((position, index) => (
            <mesh
              key={index}
              position={position as [number, number, number]}
              ref={(mesh) => {
                lenses.current[index] = mesh;
              }}
            >
              <sphereGeometry args={[0.056, 16, 12]} />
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
