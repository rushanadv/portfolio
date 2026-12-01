"use client";

import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas } from "@react-three/fiber";
import { Vector2, Vector4 } from "three";
import type { AvatarAsset } from "@/lib/avatarAssets";
import { finishBootAsset, markSceneFallback } from "@/lib/bootPreload";
import { createAsciiControls } from "@/lib/asciiControls";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { projectFrameCapture } from "@/lib/projectTransfer";
import { heroSignal } from "@/lib/heroSignal";
import { AsciiEffect, type AsciiProjectSignal } from "./AsciiEffect";
import { GlyphTunnel } from "./GlyphTunnel";
import { ProjectWorld } from "./ProjectWorld";
import { AvatarBust } from "./AvatarBust";
import { PortfolioGlyphField } from "./PortfolioGlyphField";
import { useSiteStore } from "@/store/useSiteStore";
import { SignalFallback } from "./SignalFallback";

const StackPhysics = lazy(() => import("./StackPhysics"));

function StackSlot({ display }: { display: AsciiProjectSignal }) {
  const section = useSiteStore((state) => state.activeSection);
  const phase = useSiteStore((state) => state.introState);
  const active = section === "stack" && phase === "live";
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (active) setLoaded(true);
  }, [active]);
  return loaded || active ? (
    <Suspense fallback={null}>
      <StackPhysics active={active} display={display} />
    </Suspense>
  ) : null;
}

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

function PortfolioScene({
  avatarAssets,
  light,
}: {
  avatarAssets: AvatarAsset[];
  light: boolean;
}) {
  const eyes = useMemo(
    () => ({
      left: new Vector2(-1, -1),
      right: new Vector2(-1, -1),
      scramble: 0,
    }),
    [],
  );
  const controls = useMemo(
    () =>
      createAsciiControls({
        cellSize: 8.4,
        lensRadius: 0,
        bloom: 0.68,
        curvature: 0.048,
      }),
    [],
  );
  const project = useMemo<AsciiProjectSignal>(
    () => ({
      frame: new Vector4(),
      reveal: 0,
      scramble: 0,
      wipe: 0,
    }),
    [],
  );
  const status = useRef({ rendered: false, loaded: false, fallback: false });
  const ready = useCallback(() => {
    const state = status.current;
    if (state.rendered && state.loaded)
      finishBootAsset("scene", state.fallback ? "fallback" : "ready");
  }, []);
  const onLoaded = useCallback(
    (fallback: boolean) => {
      status.current.loaded = true;
      status.current.fallback = fallback;
      ready();
    },
    [ready],
  );
  const onFirstFrame = useCallback(() => {
    status.current.rendered = true;
    ready();
  }, [ready]);

  return (
    <>
      <color attach="background" args={["#000000"]} />
      <GlyphTunnel light={light} />
      <PortfolioGlyphField />
      <ProjectWorld display={project} />
      <StackSlot display={project} />
      <AvatarBust assets={avatarAssets} eyes={eyes} onLoaded={onLoaded} />
      <AsciiEffect
        controls={controls}
        enableBloom={!light}
        sceneSignal={heroSignal}
        eyes={eyes}
        project={project}
        frameCapture={projectFrameCapture}
        onFirstFrame={onFirstFrame}
      />
    </>
  );
}

export default function Scene({
  avatarAssets,
}: {
  avatarAssets: AvatarAsset[];
}) {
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
          camera={{ position: [0, 0, 6.65], fov: 39 }}
          gl={{
            antialias: false,
            alpha: false,
            powerPreference: "high-performance",
          }}
          fallback={<ReadyFallback />}
        >
          <PortfolioScene
            light={tier === "light"}
            avatarAssets={avatarAssets}
          />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
