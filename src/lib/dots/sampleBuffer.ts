export type SampleColorMode = "photo" | "solid";
export type PortraitSampleMode = "bright" | "dark";

export interface SampleBufferOptions {
  mode?: PortraitSampleMode;
  depthScale?: number;
  colorMode?: SampleColorMode;
  /** Minimum fraction of particles reserved for the shape (excess become drifting dust). */
  minFormFraction?: number;
  /** Whether to apply a soft circular vignette (for portraits). */
  vignette?: boolean;
  /** Aspect ratio (width / height) of the sampled shape. */
  aspect: number;
}

export interface SampleBufferResult {
  posData: Float32Array;
  colData: Uint8Array;
  aspect: number;
  boneMix: number;
}

function createMulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function binarySearchCdf(cdf: Float64Array, target: number): number {
  let lo = 0;
  let hi = cdf.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (cdf[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Worker-safe RGBA importance sampler.
 * Excess particles when a shape covers a smaller area become faint drifting dust around the form.
 */
export function sampleRgbaBuffer(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
  options: SampleBufferOptions,
): SampleBufferResult {
  const mode = options.mode ?? "bright";
  const depthScale = options.depthScale ?? 0.16;
  const colorMode = options.colorMode ?? "photo";
  const useVignette = options.vignette ?? false;
  const totalPixels = width * height;

  const lumaGrid = new Float32Array(totalPixels);
  const alphaGrid = new Float32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const a = pixels[p + 3] / 255;
    alphaGrid[i] = a;
    const r = pixels[p] / 255;
    const g = pixels[p + 1] / 255;
    const b = pixels[p + 2] / 255;
    lumaGrid[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;
  }

  const cdf = new Float64Array(totalPixels);
  let cumulative = 0;
  let litPixels = 0;

  for (let y = 0; y < height; y++) {
    const ny = (y + 0.5) / height - 0.48;
    const ym = Math.max(0, y - 1) * width;
    const yp = Math.min(height - 1, y + 1) * width;
    const yc = y * width;

    for (let x = 0; x < width; x++) {
      const idx = yc + x;
      const nx = (x + 0.5) / width - 0.5;
      const vignette = useVignette
        ? (1 - smoothstep(0.29, 0.49, Math.hypot(nx, ny))) *
          (1 - smoothstep(0.22, 0.48, ny))
        : 1;

      const luma = lumaGrid[idx];
      const alpha = alphaGrid[idx];
      let weight = 0;

      if (vignette > 0.001 && alpha > 0.02) {
        if (colorMode === "solid") {
          weight = alpha > 0.35 ? vignette * Math.pow(luma, 1.15) : 0;
        } else {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(width - 1, x + 1);
          const tl = lumaGrid[ym + xm];
          const tc = lumaGrid[ym + x];
          const tr = lumaGrid[ym + xp];
          const ml = lumaGrid[yc + xm];
          const mr = lumaGrid[yc + xp];
          const bl = lumaGrid[yp + xm];
          const bc = lumaGrid[yp + x];
          const br = lumaGrid[yp + xp];
          const gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
          const gy = bl + 2 * bc + br - (tl + 2 * tc + tr);
          const edge = Math.min(1, Math.hypot(gx, gy) * 1.45);

          if (mode === "bright") {
            const lit = Math.max(0, luma - 0.115) / 0.885;
            const detailGate = smoothstep(0.06, 0.22, luma + edge * 0.55);
            weight =
              vignette * (Math.pow(lit, 1.85) + edge * 0.95 * detailGate);
          } else {
            const dark = Math.max(0, 1 - luma);
            weight = vignette * (Math.pow(dark, 1.5) + edge * 0.45);
          }
        }
      }

      if (weight > 0.015) litPixels++;
      cumulative += weight;
      cdf[idx] = cumulative;
    }
  }

  if (cumulative <= 0) {
    for (let i = 0; i < totalPixels; i++) cdf[i] = i + 1;
    cumulative = totalPixels;
    litPixels = totalPixels;
  }

  const coverage = litPixels / totalPixels;
  const minForm =
    options.minFormFraction ?? (colorMode === "solid" ? 0.64 : 0.9);
  const maxForm = colorMode === "solid" ? 0.84 : 0.96;
  const formFraction =
    colorMode === "solid"
      ? Math.min(maxForm, Math.max(minForm, coverage * 2.2))
      : Math.min(maxForm, Math.max(minForm, coverage * 1.55));
  const formCount = Math.floor(count * formFraction);

  const posData = new Float32Array(count * 4);
  const colData = new Uint8Array(count * 4);
  const rng = createMulberry32(0x52757368);
  const mask = count - 1;

  for (let i = 0; i < count; i++) {
    // Bijective permutation in Z_{2^k} interleaves form & dust particles across the buffer.
    const slot = Math.imul(i, 2654435761) & mask;
    const p4 = slot * 4;
    const seed = 0.001 + rng() * 0.998;

    if (i < formCount) {
      const u = ((i + rng()) / formCount) * cumulative;
      const pixelIdx = binarySearchCdf(cdf, u);
      const px = pixelIdx % width;
      const py = (pixelIdx / width) | 0;
      const jx = (px + rng()) / width - 0.5;
      const jy = 0.5 - (py + rng()) / height;
      const luma = lumaGrid[pixelIdx];

      posData[p4] = jx;
      posData[p4 + 1] = jy;
      posData[p4 + 2] =
        colorMode === "solid"
          ? (rng() - 0.5) * depthScale * 0.25
          : (luma - 0.3) * depthScale;
      posData[p4 + 3] = seed;

      if (colorMode === "solid") {
        colData[p4] = 236;
        colData[p4 + 1] = 233;
        colData[p4 + 2] = 226;
        colData[p4 + 3] = Math.round(Math.min(1, 0.64 + luma * 0.36) * 255);
      } else {
        const srcP = pixelIdx * 4;
        const dist = Math.hypot(jx, jy + 0.02);
        const vig = useVignette ? 1 - smoothstep(0.28, 0.49, dist) : 1;
        const lowerFade = useVignette ? 1 - smoothstep(0.24, 0.49, -jy) : 1;
        const contrastLuma = smoothstep(0.08, 0.88, luma);
        const alphaF =
          mode === "bright"
            ? Math.min(1, (0.48 + contrastLuma * 0.52) * (0.2 + 0.8 * vig))
            : Math.min(1, (0.5 + (1 - luma) * 0.5) * (0.2 + 0.8 * vig));
        colData[p4] = pixels[srcP];
        colData[p4 + 1] = pixels[srcP + 1];
        colData[p4 + 2] = pixels[srcP + 2];
        colData[p4 + 3] = Math.round(alphaF * lowerFade * 255);
      }
    } else {
      // Excess particles become faint drifting ambient dust around the form.
      const angle = rng() * Math.PI * 2;
      const rad = 0.28 + Math.pow(rng(), 0.7) * 0.68;
      posData[p4] = Math.cos(angle) * rad * 0.85;
      posData[p4 + 1] = Math.sin(angle) * rad * 0.72;
      posData[p4 + 2] = (rng() - 0.5) * 0.42;
      posData[p4 + 3] = seed;

      colData[p4] = 236;
      colData[p4 + 1] = 233;
      colData[p4 + 2] = 226;
      colData[p4 + 3] = Math.round((0.02 + rng() * 0.04) * 255);
    }
  }

  return {
    posData,
    colData,
    aspect: options.aspect,
    boneMix: colorMode === "solid" ? 1.0 : 0.38,
  };
}
