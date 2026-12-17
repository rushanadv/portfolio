import type { PortraitSampleMode, SampleBufferResult } from "./sampleBuffer";

/** Reserve the first texels in the existing sim for a contiguous, row-major lattice. */
export function pinGridSide(count: number) {
  return count >= 512 ** 2 ? 156 : count >= 256 ** 2 ? 96 : 59;
}

export function samplePinPortrait(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
  mode: PortraitSampleMode,
  aspect: number,
): SampleBufferResult {
  const side = pinGridSide(count);
  const length = side * side;
  const cropWidth = 0.8;
  const cropHeight = 0.88;
  const top = 0.015;
  const luminance = new Float32Array(length);
  const posData = new Float32Array(count * 4);
  const colData = new Uint8Array(count * 4);
  for (let i = 0; i < length; i++) {
    const u = 0.5 + (((i % side) + 0.5) / side - 0.5) * cropWidth;
    const v = top + ((Math.floor(i / side) + 0.5) / side) * cropHeight;
    const j = 4 * (Math.floor(v * height) * width + Math.floor(u * width));
    luminance[i] =
      ((rgba[j] * 0.2126 + rgba[j + 1] * 0.7152 + rgba[j + 2] * 0.0722) *
        rgba[j + 3]) /
      (255 * 255);
  }

  const neighbors = [-side, -1, 1, side];
  for (let i = 0; i < length; i++) {
    const col = i % side;
    const row = Math.floor(i / side);
    const value = luminance[i];
    let sum = value * 2;
    let weight = 2;
    // Keep the eyebrow, hairline and jaw from bleeding into adjacent planes.
    for (const offset of neighbors) {
      if ((offset === -1 && col === 0) || (offset === 1 && col === side - 1))
        continue;
      const neighbor = luminance[i + offset];
      if (neighbor === undefined) continue;
      const similarity = Math.max(0, 1 - Math.abs(value - neighbor) * 7);
      sum += neighbor * similarity;
      weight += similarity;
    }

    const soft = sum / weight;
    const depth = Math.max(0, (soft - 0.09) / 0.91);
    const grey = Math.round(255 * Math.max(0, (value - 0.078) / 0.922));
    const at = i * 4;
    posData[at] = (col + 0.5) / side - 0.5;
    posData[at + 1] = 0.5 - (row + 0.5) / side;
    posData[at + 2] = Math.pow(depth, 0.83) * (mode === "dark" ? -0.12 : 0.12);
    posData[at + 3] = ((Math.imul(i + 1, 2654435761) >>> 8) + 0.5) / 16777216;
    colData[at] = grey;
    colData[at + 1] = grey;
    colData[at + 2] = grey;
    colData[at + 3] = 255;
  }

  // Non-pin texels stay attached to the same relief until the next formation
  // reveals the denser Points layer. The fixed sim dimensions never change.
  for (let i = length; i < count; i++) {
    const from = (i % length) * 4;
    const to = i * 4;
    posData[to] = posData[from];
    posData[to + 1] = posData[from + 1];
    posData[to + 2] = posData[from + 2];
    posData[to + 3] = ((Math.imul(i + 1, 2654435761) >>> 8) + 0.5) / 16777216;
    colData[to] = colData[from];
    colData[to + 1] = colData[from + 1];
    colData[to + 2] = colData[from + 2];
    colData[to + 3] = 255;
  }

  return {
    posData,
    colData,
    aspect: (aspect * cropWidth) / cropHeight,
    boneMix: 1,
  };
}
