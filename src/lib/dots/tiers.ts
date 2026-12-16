export type DotsTier = "low" | "mid" | "high";
export type GpuTier = "2d" | DotsTier;

export interface TierSpec {
  id: DotsTier;
  /** Width & height of the square GPGPU simulation texture. */
  size: number;
  /** Total particle count (size * size). */
  count: number;
  /** Canvas DPR clamp [min, max]. */
  dpr: [number, number];
  /** Relative point-size multiplier to maintain consistent visual density. */
  pointScale: number;
  /** Per-particle alpha multiplier so 262k dots don't over-saturate under additive blend. */
  alphaScale: number;
}

export const DOTS_TIERS: Record<DotsTier, TierSpec> = {
  high: {
    id: "high",
    size: 512,
    count: 512 * 512,
    dpr: [1, 2],
    pointScale: 1.06,
    alphaScale: 0.215,
  },
  mid: {
    id: "mid",
    size: 256,
    count: 256 * 256,
    dpr: [1, 1.5],
    pointScale: 1.28,
    alphaScale: 0.34,
  },
  low: {
    id: "low",
    size: 128,
    count: 128 * 128,
    dpr: [1, 1.5],
    pointScale: 1.62,
    alphaScale: 0.56,
  },
};

export function downgradeTier(tier: DotsTier): GpuTier {
  if (tier === "high") return "mid";
  if (tier === "mid") return "low";
  return "2d";
}

export function isDotsTier(value: unknown): value is DotsTier {
  return value === "high" || value === "mid" || value === "low";
}
