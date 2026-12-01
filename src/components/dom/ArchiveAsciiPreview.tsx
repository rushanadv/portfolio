"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useEffect, useState, Suspense } from "react";
import { AsciiEffect } from "@/components/canvas/AsciiEffect";

function Cover({ src }: { src: string }) {
  const map = useTexture(src);
  const { width, height } = useThree((state) => state.viewport);
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

export default function ArchiveAsciiPreview({ src }: { src: string }) {
  const [firstFrame, setFirstFrame] = useState(false);
  const [resolved, setResolved] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(
      () => setResolved(true),
      firstFrame ? 200 : 1000,
    );
    return () => clearTimeout(timeout);
  }, [firstFrame]);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" />
      {!resolved && (
        <div className="archive-ascii">
          <Canvas
            dpr={1}
            orthographic
            gl={{ antialias: false }}
            camera={{ position: [0, 0, 5], zoom: 100 }}
          >
            <Suspense fallback={null}>
              <Cover src={src} />
              <AsciiEffect
                cellSize={10}
                enableBloom={false}
                onFirstFrame={() => setFirstFrame(true)}
              />
            </Suspense>
          </Canvas>
        </div>
      )}
    </>
  );
}
