import type { SampleBufferResult } from "./sampleBuffer";

type Cell = readonly [x: number, y: number, z: number, tone: number];

function columnsFor(count: number) {
  return count >= 512 ** 2 ? 72 : count >= 256 ** 2 ? 60 : 49;
}

function pack(
  cells: readonly Cell[],
  count: number,
  aspect: number,
  pitch: number,
): SampleBufferResult {
  const posData = new Float32Array(count * 4);
  const colData = new Uint8Array(count * 4);
  const limit = Math.min(count, cells.length);
  for (let i = 0; i < count && limit > 0; i++) {
    const [x, y, z, tone] = cells[i % limit];
    const k = i * 4;
    posData[k] = x;
    posData[k + 1] = y;
    posData[k + 2] = z;
    posData[k + 3] = ((Math.imul(i + 1, 2654435761) >>> 8) + 0.5) / 16777216;
    colData[k] = tone;
    colData[k + 1] = tone;
    colData[k + 2] = tone;
    // Inactive slab slots still contribute a faint layer if Points is used.
    colData[k + 3] = i < limit ? 255 : 7;
  }
  return {
    posData,
    colData,
    aspect,
    boneMix: 1,
    slabPitch: pitch,
    slabCount: limit,
  };
}

/** Keep a deterministic, regular lattice and let the box geometry supply extrusion. */
export function sampleVoxelText(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
  aspect: number,
) {
  const columns = columnsFor(count);
  const rows = Math.max(8, Math.round(columns / aspect));
  const cells: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    const top = Math.floor((y * height) / rows);
    const bottom = Math.max(top + 1, Math.floor(((y + 1) * height) / rows));
    for (let x = 0; x < columns; x++) {
      const left = Math.floor((x * width) / columns);
      const right = Math.max(left + 1, Math.floor(((x + 1) * width) / columns));
      let total = 0;
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++)
          total += rgba[(py * width + px) * 4 + 3];
      }
      if (total / ((right - left) * (bottom - top)) < 75) continue;
      cells.push([(x + 0.5) / columns - 0.5, 0.5 - (y + 0.5) / rows, 0, 245]);
    }
  }
  return pack(cells, count, aspect, 1 / columns);
}

/** Voxelize the existing card, arm and contribution silhouettes in three axes. */
export function voxelizeVolume(
  positions: Float32Array,
  colors: Uint8Array | undefined,
  aspect: number,
  count: number,
) {
  const columns = Math.round(columnsFor(count) * 0.76);
  const cells = new Map<string, Cell>();
  for (let k = 0; k + 3 < positions.length; k += 4) {
    const opacity = colors?.[k + 3] ?? 255;
    if (opacity < 30) continue;
    const x = Math.round(positions[k] * columns);
    const y = Math.round((positions[k + 1] * columns) / aspect);
    const z = Math.round(positions[k + 2] * columns * 0.62);
    const key = `${x},${y},${z}`;
    if (!cells.has(key)) {
      cells.set(key, [
        x / columns,
        (y * aspect) / columns,
        z / (columns * 0.62),
        Math.min(255, 85 + opacity * 0.53),
      ]);
    }
  }
  return pack([...cells.values()], count, aspect, 1 / columns);
}
