import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import type { PortraitSampleMode } from "./config";

export interface SampledFormation {
  size: number;
  count: number;
  posData: Float32Array;
  colData: Uint8Array;
  posTex: DataTexture;
  colTex: DataTexture;
  dispose: () => void;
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

async function loadImageBitmapOrElement(
  src: string,
): Promise<HTMLImageElement | ImageBitmap> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  return img;
}

function extractPixels(
  img: HTMLImageElement | ImageBitmap,
  sampleW: number,
  sampleH: number,
): Uint8ClampedArray {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(sampleW, sampleH);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      return ctx.getImageData(0, 0, sampleW, sampleH).data;
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  return ctx.getImageData(0, 0, sampleW, sampleH).data;
}

/**
 * Sample the hero portrait into GPU target position & colour DataTextures.
 * Supports "bright" (luminous face features) and "dark" (inverted ink stipple) modes.
 */
export async function samplePortraitFormation(
  src: string,
  size: number,
  options: { mode?: PortraitSampleMode; depthScale?: number } = {},
): Promise<SampledFormation> {
  const mode = options.mode ?? "bright";
  const depthScale = options.depthScale ?? 0.16;
  const count = size * size;
  const sampleDim = 512;

  const img = await loadImageBitmapOrElement(src);
  const pixels = extractPixels(img, sampleDim, sampleDim);

  const totalPixels = sampleDim * sampleDim;
  const lumaGrid = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const r = pixels[p] / 255;
    const g = pixels[p + 1] / 255;
    const b = pixels[p + 2] / 255;
    lumaGrid[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const cdf = new Float64Array(totalPixels);
  let cumulative = 0;

  for (let y = 0; y < sampleDim; y++) {
    const ny = (y + 0.5) / sampleDim - 0.48;
    const ym = Math.max(0, y - 1) * sampleDim;
    const yp = Math.min(sampleDim - 1, y + 1) * sampleDim;
    const yc = y * sampleDim;

    for (let x = 0; x < sampleDim; x++) {
      const idx = yc + x;
      const nx = (x + 0.5) / sampleDim - 0.5;
      const dist = Math.hypot(nx, ny);
      const vignette = 1 - smoothstep(0.29, 0.49, dist);

      const xm = Math.max(0, x - 1);
      const xp = Math.min(sampleDim - 1, x + 1);
      const gx = lumaGrid[yc + xp] - lumaGrid[yc + xm];
      const gy = lumaGrid[yp + x] - lumaGrid[ym + x];
      const edge = Math.min(1, Math.hypot(gx, gy) * 2.2);

      const luma = lumaGrid[idx];
      let weight = 0;
      if (vignette > 0.001) {
        if (mode === "bright") {
          const lit = Math.max(0, luma - 0.105) / 0.895;
          const detailGate = smoothstep(0.04, 0.22, luma + edge * 0.45);
          weight = vignette * (Math.pow(lit, 1.15) + edge * 0.45 * detailGate);
        } else {
          // Dark-weighted: sample shadows/hair/eyes more densely within the masked portrait.
          const dark = Math.max(0, 1 - luma);
          weight = vignette * (Math.pow(dark, 1.35) + edge * 0.28);
        }
      }

      cumulative += weight;
      cdf[idx] = cumulative;
    }
  }

  if (cumulative <= 0) {
    for (let i = 0; i < totalPixels; i++) cdf[i] = i + 1;
    cumulative = totalPixels;
  }

  const posData = new Float32Array(count * 4);
  const colData = new Uint8Array(count * 4);
  const rng = createMulberry32(0x52757368);
  const mask = count - 1;

  for (let i = 0; i < count; i++) {
    // Bijective odd-multiplier permutation in Z_{2^k} stratifies the CDF without spatial correlation.
    const stratum = Math.imul(i, 2654435761) & mask;
    const u = ((stratum + rng()) / count) * cumulative;
    const pixelIdx = binarySearchCdf(cdf, u);

    const px = pixelIdx % sampleDim;
    const py = (pixelIdx / sampleDim) | 0;
    const jx = (px + rng()) / sampleDim - 0.5;
    const jy = 0.5 - (py + rng()) / sampleDim;

    const luma = lumaGrid[pixelIdx];
    const p4 = i * 4;
    posData[p4] = jx;
    posData[p4 + 1] = jy;
    posData[p4 + 2] = (luma - 0.3) * depthScale;
    posData[p4 + 3] = 0.001 + rng() * 0.998;

    const srcP = pixelIdx * 4;
    const r = pixels[srcP];
    const g = pixels[srcP + 1];
    const b = pixels[srcP + 2];

    const dist = Math.hypot(jx, jy + 0.02);
    const vig = 1 - smoothstep(0.28, 0.49, dist);
    const alphaF =
      mode === "bright"
        ? Math.min(1, (0.38 + luma * 0.62) * (0.25 + 0.75 * vig))
        : Math.min(1, (0.45 + (1 - luma) * 0.55) * (0.25 + 0.75 * vig));

    colData[p4] = r;
    colData[p4 + 1] = g;
    colData[p4 + 2] = b;
    colData[p4 + 3] = Math.round(alphaF * 255);
  }

  const posTex = new DataTexture(posData, size, size, RGBAFormat, FloatType);
  posTex.minFilter = NearestFilter;
  posTex.magFilter = NearestFilter;
  posTex.wrapS = ClampToEdgeWrapping;
  posTex.wrapT = ClampToEdgeWrapping;
  posTex.needsUpdate = true;

  const colTex = new DataTexture(
    colData,
    size,
    size,
    RGBAFormat,
    UnsignedByteType,
  );
  colTex.minFilter = NearestFilter;
  colTex.magFilter = NearestFilter;
  colTex.wrapS = ClampToEdgeWrapping;
  colTex.wrapT = ClampToEdgeWrapping;
  colTex.needsUpdate = true;

  return {
    size,
    count,
    posData,
    colData,
    posTex,
    colTex,
    dispose: () => {
      posTex.dispose();
      colTex.dispose();
    },
  };
}
