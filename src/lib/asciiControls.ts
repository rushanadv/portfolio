export const defaultAsciiCharset =
  " .:-=+*#%@0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz<>/{}[];";

export interface AsciiControls {
  /** Glyph height in CSS pixels. */
  cellSize: number;
  /** 0 uses the phosphor palette. 1 uses the scene colors on exposed glyphs. */
  colorMix: number;
  /** Cursor-lens radius in CSS pixels. */
  lensRadius: number;
  lensStrength: number;
  wakeStrength: number;
  bloom: number;
  curvature: number;
  scanlines: number;
  rgbSplit: number;
  /** Increment to send a shockwave from the center of the canvas. */
  pulse: number;
}

export function createAsciiControls(
  initial: Partial<AsciiControls> = {},
): AsciiControls {
  return {
    cellSize: 12,
    colorMix: 0,
    lensRadius: 108,
    lensStrength: 0.8,
    wakeStrength: 0.8,
    bloom: 0.38,
    curvature: 0.065,
    scanlines: 0.12,
    rgbSplit: 1,
    pulse: 0,
    ...initial,
  };
}

export function createAsciiQualityMonitor() {
  let frames = 0;
  let windowTime = 0;
  let slowTime = 0;
  return (dt: number, visible: boolean) => {
    if (!visible || dt > 0.75) {
      frames = 0;
      windowTime = 0;
      slowTime = 0;
      return false;
    }
    frames += 1;
    windowTime += dt;
    if (windowTime < 0.25) return false;
    slowTime = frames / windowTime < 45 ? slowTime + windowTime : 0;
    frames = 0;
    windowTime = 0;
    return slowTime >= 2;
  };
}
