import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import { dotsConfig } from "./config";
import { sampleVoxelText, voxelizeVolume } from "./voxelFormation";
import { samplePinPortrait } from "./pinPortrait";
import {
  sampleRgbaBuffer,
  type PortraitSampleMode,
  type SampleBufferOptions,
} from "./sampleBuffer";

export type ImageFormationSource = {
  kind: "image";
  src: string;
  fit?: "contain" | "cover";
  vignette?: boolean;
  pinGrid?: boolean;
  sampleMode?: PortraitSampleMode;
};

export type TextFormationSource = {
  kind: "text";
  text: string;
  font?: "sans" | "serif" | "mono" | string;
  weight?: number | string;
  tracking?: number;
  italic?: boolean;
  voxel?: boolean;
};

export type PointsFormationOutput = {
  positions: Float32Array;
  colors?: Uint8Array;
  aspect?: number;
  boneMix?: number;
};

export type PointsFormationSource = {
  kind: "points";
  voxel?: boolean;
  build: (
    count: number,
  ) => PointsFormationOutput | Promise<PointsFormationOutput>;
};

export type FormationSource =
  ImageFormationSource | TextFormationSource | PointsFormationSource;

export interface ResolvedFormation {
  id: string;
  size: number;
  count: number;
  aspect: number;
  boneMix: number;
  slabPitch?: number;
  slabCount?: number;
  posData: Float32Array;
  colData: Uint8Array;
  posTex: DataTexture;
  colTex: DataTexture;
  dispose: () => void;
}

const registry = new Map<string, FormationSource>();
interface CacheEntry {
  promise: Promise<ResolvedFormation>;
  resolved?: ResolvedFormation;
}
const cache = new Map<number, Map<string, CacheEntry>>();

let worker: Worker | null = null;
let workerFailed = false;
let nextJobId = 1;
const pendingJobs = new Map<
  number,
  {
    resolve: (res: {
      posData: Float32Array;
      colData: Uint8Array;
      aspect: number;
      boneMix: number;
    }) => void;
    reject: (err: Error) => void;
  }
>();

function getWorker(): Worker | null {
  if (
    workerFailed ||
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (!worker) {
    try {
      worker = new Worker(new URL("./sampler.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data as
          | {
              id: number;
              ok: true;
              posBuffer: ArrayBuffer;
              colBuffer: ArrayBuffer;
              aspect: number;
              boneMix: number;
            }
          | { id: number; ok: false; error: string };
        const job = pendingJobs.get(msg.id);
        if (!job) return;
        pendingJobs.delete(msg.id);
        if (msg.ok) {
          job.resolve({
            posData: new Float32Array(msg.posBuffer),
            colData: new Uint8Array(msg.colBuffer),
            aspect: msg.aspect,
            boneMix: msg.boneMix,
          });
        } else {
          job.reject(new Error(msg.error));
        }
      };
      worker.onerror = () => {
        workerFailed = true;
        for (const [, job] of pendingJobs) {
          job.reject(new Error("Sampler worker error"));
        }
        pendingJobs.clear();
        worker?.terminate();
        worker = null;
      };
    } catch {
      workerFailed = true;
      return null;
    }
  }
  return worker;
}

function runWorkerBuffer(
  buffer: ArrayBuffer,
  width: number,
  height: number,
  count: number,
  options: SampleBufferOptions,
) {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(
      sampleRgbaBuffer(
        new Uint8ClampedArray(buffer),
        width,
        height,
        count,
        options,
      ),
    );
  }
  const id = nextJobId++;
  const fallbackCopy = new Uint8ClampedArray(buffer);
  return new Promise<{
    posData: Float32Array;
    colData: Uint8Array;
    aspect: number;
    boneMix: number;
  }>((resolve, reject) => {
    pendingJobs.set(id, { resolve, reject });
    w.postMessage(
      { id, kind: "buffer", buffer, width, height, count, options },
      [buffer],
    );
  }).catch(() => sampleRgbaBuffer(fallbackCopy, width, height, count, options));
}

function resolveFontFamily(font?: string): string {
  if (typeof document === "undefined") return "sans-serif";
  const style = getComputedStyle(document.body);
  if (!font || font === "sans") {
    return style.fontFamily || '"Inter Tight", sans-serif';
  }
  if (font === "serif") {
    const val = getComputedStyle(document.documentElement).getPropertyValue(
      "--font-serif-v4",
    );
    return val
      ? `${val}, Georgia, serif`
      : '"Instrument Serif", Georgia, serif';
  }
  if (font === "mono") {
    const val = getComputedStyle(document.documentElement).getPropertyValue(
      "--font-jetbrains",
    );
    return val ? `${val}, monospace` : '"JetBrains Mono", monospace';
  }
  return font;
}

async function sampleImageOnMain(source: ImageFormationSource, count: number) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = source.src;
  await img.decode();

  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const sampleDim = 512;
  const w =
    aspect >= 1 ? sampleDim : Math.max(128, Math.round(sampleDim * aspect));
  const h =
    aspect >= 1 ? Math.max(128, Math.round(sampleDim / aspect)) : sampleDim;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  if (source.pinGrid)
    return samplePinPortrait(
      imgData.data,
      w,
      h,
      count,
      dotsConfig.sampleMode,
      aspect,
    );
  return sampleRgbaBuffer(imgData.data, w, h, count, {
    mode: source.sampleMode ?? dotsConfig.sampleMode,
    depthScale: dotsConfig.depthScale,
    colorMode: "photo",
    vignette: source.vignette ?? false,
    aspect,
  });
}

async function sampleImageSource(source: ImageFormationSource, count: number) {
  const mode = source.sampleMode ?? dotsConfig.sampleMode;
  const w = getWorker();
  if (w && typeof createImageBitmap !== "undefined") {
    const id = nextJobId++;
    try {
      return await new Promise<{
        posData: Float32Array;
        colData: Uint8Array;
        aspect: number;
        boneMix: number;
      }>((resolve, reject) => {
        pendingJobs.set(id, { resolve, reject });
        w.postMessage({
          id,
          kind: "image",
          src: source.src,
          fit: source.fit ?? "contain",
          count,
          mode,
          depthScale: dotsConfig.depthScale,
          vignette: source.vignette ?? false,
          pinGrid: source.pinGrid,
        });
      });
    } catch {
      return sampleImageOnMain(source, count);
    }
  }
  return sampleImageOnMain(source, count);
}

async function sampleTextSource(source: TextFormationSource, count: number) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const lines = source.text.split("\n").filter((l) => l.length > 0);
  const family = resolveFontFamily(source.font);
  const weight = source.weight ?? 500;
  const stylePrefix = source.italic ? "italic " : "";
  const tracking = source.tracking ?? -0.04;

  const width = 960;
  const lineHeightRatio = 0.94;
  const baseFontSize = lines.length > 1 ? 156 : 190;

  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = width;
  measureCanvas.height = 512;
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) throw new Error("2D canvas context unavailable");

  const setFont = (ctx: CanvasRenderingContext2D, px: number) => {
    ctx.font = `${stylePrefix}${weight} ${px}px ${family}`;
  };

  setFont(mctx, baseFontSize);
  let maxLineW = 0;
  for (const line of lines) {
    const metrics = mctx.measureText(line);
    const extraTrack = Math.max(0, line.length - 1) * tracking * baseFontSize;
    maxLineW = Math.max(maxLineW, metrics.width + extraTrack);
  }

  const fitScale = Math.min(1, (width * 0.86) / Math.max(1, maxLineW));
  const fontSize = Math.max(42, Math.round(baseFontSize * fitScale));
  const linePx = fontSize * lineHeightRatio;
  const height = Math.max(
    240,
    Math.round(lines.length * linePx + fontSize * 0.55),
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable");

  ctx.clearRect(0, 0, width, height);
  setFont(ctx, fontSize);
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  const letterSpacingPx = tracking * fontSize;
  const totalBlockH = (lines.length - 1) * linePx;
  const startY = height / 2 - totalBlockH / 2;

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const y = startY + li * linePx;
    if (Math.abs(letterSpacingPx) > 0.5 && "letterSpacing" in ctx) {
      (
        ctx as CanvasRenderingContext2D & { letterSpacing: string }
      ).letterSpacing = `${letterSpacingPx.toFixed(1)}px`;
    }
    ctx.fillText(line, width / 2, y);
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  // Compute tight bounding box aspect so formations keep crisp proportions inside any anchor.
  const data = imgData.data;
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 24;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.max(64, Math.min(width - cropX, maxX - minX + pad * 2));
  const cropH = Math.max(64, Math.min(height - cropY, maxY - minY + pad * 2));

  const cropped = ctx.getImageData(cropX, cropY, cropW, cropH);
  const aspect = cropW / Math.max(1, cropH);

  if (source.voxel)
    return sampleVoxelText(cropped.data, cropW, cropH, count, aspect);

  return runWorkerBuffer(cropped.data.buffer, cropW, cropH, count, {
    colorMode: "solid",
    depthScale: dotsConfig.depthScale,
    aspect,
  });
}

async function samplePointsSource(
  source: PointsFormationSource,
  count: number,
) {
  const out = await source.build(
    source.voxel ? Math.min(count, 32_768) : count,
  );
  if (source.voxel)
    return voxelizeVolume(out.positions, out.colors, out.aspect ?? 1, count);
  const posData = new Float32Array(count * 4);
  const colData = new Uint8Array(count * 4);

  const provided = Math.min(count, Math.floor(out.positions.length / 4));
  posData.set(out.positions.subarray(0, provided * 4));

  if (out.colors) {
    const colProvided = Math.min(count, Math.floor(out.colors.length / 4));
    colData.set(out.colors.subarray(0, colProvided * 4));
  } else {
    for (let i = 0; i < provided; i++) {
      const p4 = i * 4;
      colData[p4] = 236;
      colData[p4 + 1] = 233;
      colData[p4 + 2] = 226;
      colData[p4 + 3] = 240;
    }
  }

  for (let i = provided; i < count; i++) {
    const p4 = i * 4;
    const t = ((i * 2654435761) >>> 0) / 4294967296;
    const angle = t * Math.PI * 2;
    const r = 0.35 + ((i * 7) % 19) * 0.025;
    posData[p4] = Math.cos(angle) * r;
    posData[p4 + 1] = Math.sin(angle) * r;
    posData[p4 + 2] = (t - 0.5) * 0.3;
    posData[p4 + 3] = 0.001 + t * 0.998;

    colData[p4] = 236;
    colData[p4 + 1] = 233;
    colData[p4 + 2] = 226;
    colData[p4 + 3] = 16;
  }

  return {
    posData,
    colData,
    aspect: out.aspect ?? 1,
    boneMix: out.boneMix ?? 1,
  };
}

function formationKey(id: string) {
  if (id !== "portrait") return id;
  return dotsConfig.sampleMode === "dark" ? "portrait:dark" : "portrait:bright";
}

function toTextures(
  id: string,
  size: number,
  sampled: {
    posData: Float32Array;
    colData: Uint8Array;
    aspect: number;
    boneMix: number;
    slabPitch?: number;
    slabCount?: number;
  },
): ResolvedFormation {
  const posTex = new DataTexture(
    sampled.posData,
    size,
    size,
    RGBAFormat,
    FloatType,
  );
  posTex.minFilter = NearestFilter;
  posTex.magFilter = NearestFilter;
  posTex.wrapS = ClampToEdgeWrapping;
  posTex.wrapT = ClampToEdgeWrapping;
  posTex.needsUpdate = true;

  const colTex = new DataTexture(
    sampled.colData,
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
    id,
    size,
    count: size * size,
    aspect: sampled.aspect,
    boneMix: sampled.boneMix,
    slabPitch: sampled.slabPitch,
    slabCount: sampled.slabCount,
    posData: sampled.posData,
    colData: sampled.colData,
    posTex,
    colTex,
    dispose: () => {
      posTex.dispose();
      colTex.dispose();
    },
  };
}

/** Register a named formation source (image, text, or custom points builder). */
export function registerFormation(id: string, source: FormationSource) {
  registry.set(id, source);
}

export function hasFormation(id: string): boolean {
  return registry.has(id);
}

export function listFormations(): string[] {
  return [...registry.keys()];
}

/** Resolve and cache a formation's GPU DataTextures for the given grid size. */
export function resolveFormation(
  id: string,
  size: number,
): Promise<ResolvedFormation> {
  const key = formationKey(id);
  const source = registry.get(id);
  if (!source) {
    return Promise.reject(new Error(`Unknown formation "${id}"`));
  }

  let formations = cache.get(size);
  if (!formations) {
    formations = new Map();
    cache.set(size, formations);
  }
  const existing = formations.get(key);
  if (existing) return existing.promise;

  const count = size * size;
  const promise = (async () => {
    if (source.kind === "image") return sampleImageSource(source, count);
    if (source.kind === "text") return sampleTextSource(source, count);
    return samplePointsSource(source, count);
  })().then((sampled) => {
    if (cache.get(size) !== formations) {
      throw new Error("Formation cache released");
    }
    entry.resolved = toTextures(id, size, sampled);
    return entry.resolved;
  });

  const entry: CacheEntry = { promise };
  formations.set(key, entry);
  promise.catch(() => {
    formations.delete(key);
  });
  return promise;
}

/** Resolve user text without adding it to the persistent formation registry. */
export async function resolveTextFormation(
  id: string,
  text: string,
  size: number,
) {
  const sampled = await sampleTextSource({ kind: "text", text }, size * size);
  return toTextures(id, size, sampled);
}

export function getCachedFormation(
  id: string,
  size: number,
): ResolvedFormation | null {
  return cache.get(size)?.get(formationKey(id))?.resolved ?? null;
}

/** Dispose cached formation DataTextures (and terminate worker on full unmount). */
export function clearFormationCache(keepSize?: number) {
  for (const [size, formations] of cache) {
    if (size === keepSize) continue;
    cache.delete(size);
    for (const { resolved } of formations.values()) resolved?.dispose();
    formations.clear();
  }
  if (keepSize === undefined && worker) {
    for (const [, job] of pendingJobs) {
      job.reject(new Error("Sampler worker terminated"));
    }
    pendingJobs.clear();
    worker.terminate();
    worker = null;
  }
}
