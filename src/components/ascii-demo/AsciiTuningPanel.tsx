"use client";

import { Leva, useControls } from "leva";
import type { AsciiControls } from "@/lib/asciiControls";
import styles from "./demo.module.css";

export default function AsciiTuningPanel({
  controls,
  charset,
  setCharset,
}: {
  controls: AsciiControls;
  charset: string;
  setCharset: (value: string) => void;
}) {
  const slider = (
    key: Exclude<keyof AsciiControls, "pulse">,
    label: string,
    min: number,
    max: number,
    step: number,
  ) => ({
    value: controls[key],
    label,
    min,
    max,
    step,
    onChange: (value: number) => {
      controls[key] = value;
    },
  });

  useControls({
    cellSize: slider("cellSize", "Cell size (px)", 5, 30, 1),
    colorMix: slider("colorMix", "Scene color", 0, 1, 0.01),
    lensRadius: slider("lensRadius", "Lens radius (px)", 0, 260, 1),
    lensStrength: slider("lensStrength", "Lens strength", 0, 1, 0.01),
    wakeStrength: slider("wakeStrength", "Wake", 0, 1, 0.01),
    bloom: slider("bloom", "Bloom", 0, 1, 0.01),
    curvature: slider("curvature", "Curvature", 0, 0.2, 0.001),
    scanlines: slider("scanlines", "Scanlines", 0, 0.45, 0.01),
    rgbSplit: slider("rgbSplit", "RGB split", 0, 1.5, 0.01),
    charset: {
      label: "Charset",
      value: charset,
      onChange: (value: string) => setCharset(value),
    },
  });

  return (
    <aside className={styles.tuning} aria-label="Development controls">
      <details>
        <summary>ASCII controls</summary>
        <Leva fill titleBar={false} hideCopyButton />
      </details>
    </aside>
  );
}
