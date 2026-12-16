import type { PortraitSampleMode } from "./sampleBuffer";
import type { GpuTier } from "./tiers";

export type { PortraitSampleMode };
export type WorkDotsMode = "text" | "image";

export interface DotsConfig {
  spring: number;
  damping: number;
  curlAmp: number;
  curlFreq: number;
  repelRadiusPct: number;
  repelForce: number;
  swirlForce: number;
  shockStrength: number;
  shockSpeed: number;
  shockWidth: number;
  attractRadiusPct: number;
  attractForce: number;
  orbitForce: number;
  scrollForce: number;
  pointSize: number;
  boneMix: number;
  depthScale: number;
  sampleMode: PortraitSampleMode;
  workMode: WorkDotsMode;
}

export const DEFAULT_DOTS_CONFIG: DotsConfig = {
  spring: 26,
  damping: 5.2,
  curlAmp: 0.22,
  curlFreq: 1.45,
  repelRadiusPct: 0.12,
  repelForce: 18,
  swirlForce: 11,
  shockStrength: 15,
  shockSpeed: 11,
  shockWidth: 0.72,
  attractRadiusPct: 0.55,
  attractForce: 20,
  orbitForce: 13,
  scrollForce: 1.35,
  pointSize: 1.0,
  boneMix: 0.26,
  depthScale: 0.16,
  sampleMode: "bright",
  workMode: "text",
};

/** Mutable simulation parameters read every frame by DotsSim / DotsPoints / DotsDebug. */
export const dotsConfig: DotsConfig = { ...DEFAULT_DOTS_CONFIG };

/** Mutable runtime telemetry and debug hooks (never React state). */
export const dotsRuntime = {
  fps: 60,
  tier: "high" as GpuTier,
  count: 0,
  attractHold: false,
  reducedMotion: false,
  fromId: "portrait",
  toId: "portrait",
  morphT: 0,
  debugBlast: null as null | (() => void),
  debugToggleAttract: null as null | (() => boolean),
  debugSetTier: null as null | ((tier: GpuTier) => void),
  debugSetSampleMode: null as null | ((mode: PortraitSampleMode) => void),
  debugSetWorkMode: null as null | ((mode: WorkDotsMode) => void),
};
