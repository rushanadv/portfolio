import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";

/** From the lightest character to the heaviest, so ink can stand for light. */
const ramp = ".,:;~+!r<(=?*[lL7vT{fi1JYnuCoI243eV5SPX$ZAE96qH8K#&DR0gNWBM@";
const letters = `${ramp}-|/\\`;

/**
 * How much a character says about the light at its spot. At 0 every character
 * is chance, which is all grain; at 1 it is clean ASCII art with no grain left.
 */
const clarity = 0.56;

/** A character for a tone from 0 to 1. */
export const glyphFor = (tone: number) =>
  Math.round(
    (Math.max(0, Math.min(1, tone)) * clarity + Math.random() * (1 - clarity)) *
      (ramp.length - 1),
  );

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
