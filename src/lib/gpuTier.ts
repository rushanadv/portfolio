export type GpuTier = "static" | "2d" | "mid" | "high";

export async function getGpuTier(): Promise<GpuTier> {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  if (matchMedia("(max-width: 767px), (pointer: coarse)").matches) return "2d";

  const gl = document.createElement("canvas").getContext("webgl2", {
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return "2d";
  try {
    const { getGPUTier } = await import("detect-gpu");
    const timeout = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 750);
    });
    const gpu = await Promise.race([
      getGPUTier({ glContext: gl, benchmarksURL: "/gpu" }),
      timeout,
    ]);
    if (!gpu) return "mid";
    if (gpu.isMobile || gpu.tier === 0) return "2d";
    return gpu.tier >= 3 ? "high" : "mid";
  } catch {
    return "mid";
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
