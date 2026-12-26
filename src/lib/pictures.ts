import { DataTexture, LinearFilter, Texture } from "three";

export async function picture(src: string) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
}

export function stillTexture(image: TexImageSource) {
  const texture = new Texture(image as HTMLImageElement);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** One clear pixel, for places that have no picture yet. */
export function nothingAt() {
  const texture = new DataTexture(new Uint8Array(4), 1, 1);
  texture.needsUpdate = true;
  return texture;
}
