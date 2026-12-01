"use client";

import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Effect } from "postprocessing";
import { markSceneFallback } from "@/lib/bootPreload";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { crtFragment } from "@/shaders/crt";
import { PortfolioGlyphField } from "./PortfolioGlyphField";
import { SignalFallback } from "./SignalFallback";

function ReadyFallback() {
  useEffect(markSceneFallback, []);
  return <SignalFallback />;
}

class CanvasBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <ReadyFallback /> : this.props.children;
  }
}

function CrtEffect() {
  const effect = useMemo(() => new Effect("SignalCRT", crtFragment), []);
  useEffect(() => () => effect.dispose(), [effect]);
  return <primitive object={effect} dispose={null} />;
}

export default function Scene() {
  const [tier, setTier] = useState<GpuTier | null>(null);
  useEffect(() => {
    const media = [
      matchMedia("(prefers-reduced-motion: reduce)"),
      matchMedia("(max-width: 760px), (pointer: coarse)"),
    ];
    const update = () => setTier(getGpuTier());
    update();
    for (const query of media) query.addEventListener("change", update);
    return () => {
      for (const query of media) query.removeEventListener("change", update);
    };
  }, []);

  if (tier === null) return <SignalFallback />;
  if (tier === "fallback") return <ReadyFallback />;
  return (
    <div className="scene" aria-hidden="true">
      <CanvasBoundary>
        <Canvas
          dpr={tier === "light" ? 1 : [1, 1.35]}
          gl={{
            antialias: false,
            alpha: true,
            powerPreference: "high-performance",
          }}
          performance={{ min: 0.75 }}
          fallback={<ReadyFallback />}
        >
          <Suspense fallback={null}>
            <PortfolioGlyphField light={tier === "light"} />
            {tier === "full" && (
              <>
                <AdaptiveDpr />
                <EffectComposer multisampling={0}>
                  <Bloom
                    intensity={0.24}
                    luminanceThreshold={0.36}
                    mipmapBlur
                  />
                  <CrtEffect />
                </EffectComposer>
              </>
            )}
          </Suspense>
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
