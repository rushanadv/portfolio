import { samplePinPortrait } from "./pinPortrait";
import { sampleRgbaBuffer, type SampleBufferOptions } from "./sampleBuffer";

type WorkerRequest =
  | {
      id: number;
      kind: "buffer";
      buffer: ArrayBuffer;
      width: number;
      height: number;
      count: number;
      options: SampleBufferOptions;
    }
  | {
      id: number;
      kind: "image";
      src: string;
      fit: "contain" | "cover";
      count: number;
      mode: "bright" | "dark";
      depthScale: number;
      vignette: boolean;
      pinGrid?: boolean;
    };

async function handleImage(msg: Extract<WorkerRequest, { kind: "image" }>) {
  const response = await fetch(msg.src);
  if (!response.ok) {
    throw new Error(`Failed to fetch image ${msg.src}: ${response.status}`);
  }
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);
  const aspect = bitmap.width / Math.max(1, bitmap.height);

  const sampleDim = 512;
  const w =
    aspect >= 1 ? sampleDim : Math.max(128, Math.round(sampleDim * aspect));
  const h =
    aspect >= 1 ? Math.max(128, Math.round(sampleDim / aspect)) : sampleDim;

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("OffscreenCanvas 2D context unavailable");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, w, h);
  if (msg.pinGrid)
    return samplePinPortrait(imgData.data, w, h, msg.count, msg.mode, aspect);
  return sampleRgbaBuffer(imgData.data, w, h, msg.count, {
    mode: msg.mode,
    depthScale: msg.depthScale,
    colorMode: "photo",
    vignette: msg.vignette,
    aspect,
  });
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    const result =
      msg.kind === "image"
        ? await handleImage(msg)
        : sampleRgbaBuffer(
            new Uint8ClampedArray(msg.buffer),
            msg.width,
            msg.height,
            msg.count,
            msg.options,
          );

    self.postMessage(
      {
        id: msg.id,
        ok: true,
        posBuffer: result.posData.buffer,
        colBuffer: result.colData.buffer,
        aspect: result.aspect,
        boneMix: result.boneMix,
      },
      { transfer: [result.posData.buffer, result.colData.buffer] },
    );
  } catch (error) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
