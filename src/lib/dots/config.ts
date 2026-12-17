import type { PortraitSampleMode } from "./sampleBuffer";
import type { GpuTier } from "./tiers";

export type { PortraitSampleMode };
export type WorkDotsMode = "auto" | "text" | "image";
export type CertsDotsMode = "cards" | "count";
export type ToneMode = "auto" | "dark" | "light";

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
  pinWidth: number;
  pinDepth: number;
  pinDotSpacing: number;
  boneMix: number;
  depthScale: number;
  sampleMode: PortraitSampleMode;
  workMode: WorkDotsMode;
  certsMode: CertsDotsMode;
  toneMode: ToneMode;
}

export const DEFAULT_DOTS_CONFIG: DotsConfig = {
  spring: 28.5,
  damping: 4.9,
  curlAmp: 0.16,
  curlFreq: 1.45,
  repelRadiusPct: 0.12,
  repelForce: 20,
  swirlForce: 12.5,
  shockStrength: 16,
  shockSpeed: 9.6,
  shockWidth: 0.48,
  attractRadiusPct: 0.55,
  attractForce: 22,
  orbitForce: 14,
  scrollForce: 1.35,
  pointSize: 1.0,
  pinWidth: 0.87,
  pinDepth: 1,
  pinDotSpacing: 3,
  boneMix: 0.26,
  depthScale: 0.16,
  sampleMode: "bright",
  workMode: "auto",
  certsMode: "cards",
  toneMode: "auto",
};

/** Mutable simulation parameters read every frame by DotsSim / DotsPoints / DotsDebug. */
export const dotsConfig: DotsConfig = { ...DEFAULT_DOTS_CONFIG };

/** Mutable runtime telemetry and debug hooks (never React state). */
export const dotsRuntime = {
  fps: 60,
  tier: "high" as GpuTier,
  count: 0,
  slabCount: 0,
  attractHold: false,
  renderPins: true,
  reducedMotion: false,
  tone: 0,
  fromId: "portrait",
  toId: "portrait",
  morphT: 0,
  debugBlast: null as null | (() => void),
  debugToggleAttract: null as null | (() => boolean),
  debugSetTier: null as null | ((tier: GpuTier) => void),
  debugSetSampleMode: null as null | ((mode: PortraitSampleMode) => void),
  debugSetWorkMode: null as null | ((mode: WorkDotsMode) => void),
  debugSetCertsMode: null as null | ((mode: CertsDotsMode) => void),
  debugSetToneMode: null as null | ((mode: ToneMode) => void),
};
