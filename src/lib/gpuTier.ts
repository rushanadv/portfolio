import type { GpuTier } from "@/lib/dots/tiers";

export type { GpuTier };

function hasFloatTargets(gl: WebGL2RenderingContext): boolean {
  const floatExt = gl.getExtension("EXT_color_buffer_float");
  const halfFloatExt = gl.getExtension("EXT_color_buffer_half_float");
  const vertexTexUnits = gl.getParameter(
    gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS,
  ) as number;
  return Boolean((floatExt || halfFloatExt) && vertexTexUnits > 0);
}

function detectAppleSiliconTier(gl: WebGL2RenderingContext): GpuTier | null {
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  if (!dbg) return null;
  const renderer = String(
    gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "",
  ).toLowerCase();
  // Newer Apple Silicon (e.g. M5) may not yet exist in detect-gpu's static JSON.
  const mMatch = renderer.match(/apple\s+m(\d+)/);
  if (mMatch) {
    const gen = Number(mMatch[1]);
    if (gen >= 3 || /pro|max|ultra/.test(renderer)) return "high";
    return "mid";
  }
  return null;
}

export async function getGpuTier(): Promise<GpuTier> {
  const mobileLike = matchMedia(
    "(max-width: 767px), (pointer: coarse)",
  ).matches;

  const gl = document.createElement("canvas").getContext("webgl2", {
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl || !hasFloatTargets(gl)) {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return "2d";
  }

  try {
    // Touch devices start at the low budget and can fall back on measured FPS.
    // The bundled benchmark files cover desktop GPUs only.
    if (mobileLike) return "low";
    const appleTier = detectAppleSiliconTier(gl);
    const { getGPUTier } = await import("detect-gpu");
    const timeout = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 750);
    });
    const gpu = await Promise.race([
      getGPUTier({ glContext: gl, benchmarksURL: "/gpu" }),
      timeout,
    ]);
    if (appleTier && (!gpu || gpu.type === "FALLBACK" || gpu.tier < 3)) {
      return appleTier;
    }
    if (!gpu || gpu.type === "FALLBACK") return "mid";
    if (gpu.isMobile || gpu.tier === 0) return "2d";
    if (gpu.tier === 1) return "low";
    return gpu.tier >= 3 ? "high" : "mid";
  } catch {
    return "mid";
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
