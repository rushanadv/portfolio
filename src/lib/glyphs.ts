import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";

const letters =
  "RUSHANZDVI0123456789{}()<>[]/=+*&#%$@;:abcdefghijklmnopqrstuvwxy";

/** Where a typed letter or digit is, in whichever case we have it, or -1. */
export const glyphOf = (letter: string) => {
  const exact = letters.indexOf(letter);
  if (exact >= 0) return exact;
  const lower = letters.indexOf(letter.toLowerCase());
  return lower >= 0 ? lower : letters.indexOf(letter.toUpperCase());
};

/** The 64 characters everything is made of, in an 8 by 8 grid. */
export function atlas() {
  const canvas = document.createElement("canvas");
  const size = 64;
  canvas.width = canvas.height = size * 8;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `800 ${size * 0.92}px ui-monospace, Menlo, Consolas, monospace`;
  for (let i = 0; i < 64; i++)
    context.fillText(
      letters[i],
      (i % 8) * size + size / 2,
      Math.floor(i / 8) * size + size * 0.54,
    );
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}
