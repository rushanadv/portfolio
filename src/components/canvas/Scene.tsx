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
import type { ContributionCalendar } from "@/lib/contributionData";
import { finishBootAsset, markSceneFallback } from "@/lib/bootPreload";
import { createAsciiControls } from "@/lib/asciiControls";
import { observeRenderVisibility } from "@/lib/renderVisibility";
import { projectFrameCapture } from "@/lib/projectTransfer";
import { heroSignal } from "@/lib/heroSignal";
import { AsciiEffect, type AsciiProjectSignal } from "./AsciiEffect";
import { GlyphTunnel } from "./GlyphTunnel";
import { ProjectWorld } from "./ProjectWorld";
import { AvatarBust } from "./AvatarBust";
import { site } from "@/content/site";
import { SignalObject } from "./SignalObject";
import { Relay } from "./relay/Relay";
import { PortfolioGlyphField } from "./PortfolioGlyphField";
import { useSiteStore } from "@/store/useSiteStore";
import { SignalFallback } from "./SignalFallback";
import { ContributionTerrain } from "./ContributionTerrain";

const StackPhysics = lazy(() => import("./StackPhysics"));

function TerrainSlot({ calendar }: { calendar: ContributionCalendar }) {
  const active = useSiteStore((state) => state.terrainActive);
  return active ? <ContributionTerrain calendar={calendar} /> : null;
}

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
  calendar,
}: {
  avatarAssets: AvatarAsset[];
  light: boolean;
  calendar: ContributionCalendar | null;
}) {
  const eyes = useMemo(
    () => ({
      left: new Vector2(-1, -1),
      right: new Vector2(-1, -1),
      scramble: 0,
      wink: 0,
    }),
    [],
  );
  const controls = useMemo(
    () =>
      createAsciiControls({
        cellSize: light ? 13.5 : 8.4,
        lensRadius: 0,
        bloom: 0.68,
        curvature: 0.048,
      }),
    [light],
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
  const reduced = useRef(false);
  const signalOpacity = useRef(0);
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
  useEffect(() => {
    if (!calendar) return;
    const store = useSiteStore.getState();
    store.setTerrainAvailable(true);
    return () => store.setTerrainAvailable(false);
  }, [calendar]);

  return (
    <>
      <color attach="background" args={["#000000"]} />
      <GlyphTunnel light={light} />
      <PortfolioGlyphField signalOpacity={signalOpacity} />
      <SignalObject
        light={light}
        reduced={reduced}
        controls={controls}
        opacity={signalOpacity}
      />
      <Relay light={light} reduced={reduced} />
      <ProjectWorld display={project} />
      {calendar && <TerrainSlot calendar={calendar} />}
      {!site.stackComingSoon && <StackSlot display={project} />}
      <AvatarBust
        lightTier={light}
        assets={avatarAssets}
        eyes={eyes}
        onLoaded={onLoaded}
      />
      <AsciiEffect
        controls={controls}
        enableBloom={!light}
        sceneSignal={heroSignal}
        eyes={eyes}
        project={project}
        frameCapture={projectFrameCapture}
        onFirstFrame={onFirstFrame}
        onQualityChange={(quality) => {
          reduced.current = quality === "reduced";
          if (calendar)
            useSiteStore.getState().setTerrainAvailable(quality === "full");
        }}
      />
    </>
  );
}

export default function Scene({
  avatarAssets,
  light,
  calendar,
}: {
  avatarAssets: AvatarAsset[];
  light: boolean;
  calendar: ContributionCalendar | null;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (surface.current)
      return observeRenderVisibility(surface.current, setRunning);
  }, []);
  return (
    <div
      className="scene"
      ref={surface}
      aria-hidden="true"
      data-gpu-tier={light ? "mid" : "high"}
    >
      <CanvasBoundary>
        <Canvas
          dpr={light ? 1 : [1, 1.35]}
          frameloop={running ? "always" : "never"}
          camera={{ position: [0, 0, 6.65], fov: 39 }}
          gl={{
            antialias: false,
            alpha: false,
            powerPreference: "high-performance",
          }}
          fallback={<ReadyFallback />}
        >
          <PortfolioScene
            light={light}
            avatarAssets={avatarAssets}
            calendar={calendar}
          />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
