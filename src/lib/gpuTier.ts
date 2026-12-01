export type GpuTier = "fallback" | "light" | "full";

export function getGpuTier(): GpuTier {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "fallback";
  const context = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!context) return "fallback";
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return matchMedia("(max-width: 760px), (pointer: coarse)").matches
    ? "light"
    : "full";
}
