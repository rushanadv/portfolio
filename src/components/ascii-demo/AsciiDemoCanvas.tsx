"use client";

import { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Mesh } from "three";
import {
  AsciiEffect,
  type AsciiControls,
  type AsciiQuality,
} from "@/components/canvas/AsciiEffect";

function Knot() {
  const mesh = useRef<Mesh>(null);
  const { width, height } = useThree((state) => state.viewport);
  const mobile = useThree((state) => state.size.width <= 760);
  const scale = Math.min(0.91, width * (mobile ? 0.22 : 0.206));

  useFrame((_, dt) => {
    if (!mesh.current) return;
    const step = Math.min(dt, 0.08);
    mesh.current.rotation.y += step * 0.3;
    mesh.current.rotation.z += step * 0.13;
  });

  return (
    <mesh
      ref={mesh}
      position={[
        mobile ? 0 : width * 0.17,
        height * (mobile ? 0.16 : 0.025),
        0,
      ]}
      scale={scale}
      rotation={[MathUtils.degToRad(24), -0.35, -0.3]}
    >
      <torusKnotGeometry args={[1.13, 0.365, 180, 30, 2, 3]} />
      <meshStandardMaterial
        color="#b1b9d1"
        emissive="#929ecc"
        emissiveIntensity={0.24}
        roughness={0.38}
        metalness={0.08}
      />
    </mesh>
  );
}

export default function AsciiDemoCanvas({
  controls,
  charset,
  light,
  onQualityChange,
}: {
  controls: AsciiControls;
  charset: string;
  light: boolean;
  onQualityChange: (quality: AsciiQuality) => void;
}) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      dpr={light ? 1 : [1, 1.5]}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      }}
    >
      <color attach="background" args={["#000000"]} />
      <ambientLight color="#8f9eff" intensity={0.72} />
      <directionalLight color="#b5dcff" position={[2, 3, 4]} intensity={2.15} />
      <directionalLight
        color="#fc547c"
        position={[-4, 0.9, 1.4]}
        intensity={2.15}
      />
      <directionalLight
        color="#3784ec"
        position={[1, -3, -2]}
        intensity={2.3}
      />
      <Knot />
      <AsciiEffect
        controls={controls}
        charset={charset}
        enableBloom={!light}
        onQualityChange={onQualityChange}
      />
    </Canvas>
  );
}
