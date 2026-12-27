import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";

const letters =
  ".,:;~+!r<(=?*[lL7vT{fi1JYnuCoI243eV5SPX$ZAE96qH8K#&DR0gNWBM@-|/\\";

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
