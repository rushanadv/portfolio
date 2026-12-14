import { CanvasTexture, LinearFilter, Vector2 } from "three";

import { defaultAsciiCharset } from "./asciiControls";

const columns = 16;
const glyphWidth = 32;
const glyphHeight = 48;
const maxCharacters = 128;

export function createGlyphAtlas(charset: string) {
  const unique = (characters: string) =>
    Array.from(new Set(Array.from(characters))).filter(
      (character) => !/[\p{Cc}\p{Cf}]/u.test(character),
    );
  const requested = unique(charset).slice(0, maxCharacters);
  const characters = requested.some((character) => character.trim())
    ? requested
    : unique(defaultAsciiCharset);
  const canvas = document.createElement("canvas");
  canvas.width = columns * glyphWidth;
  canvas.height = Math.ceil((characters.length * 2) / columns) * glyphHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Cannot create the ASCII glyph atlas.");

  context.fillStyle = "#fff";
  context.font = "36px monospace";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  const draw = (character: string, index: number) => {
    const x = (index % columns) * glyphWidth;
    const y = Math.floor(index / columns) * glyphHeight;
    context.fillText(character, x + glyphWidth / 2, y + 36, glyphWidth - 4);
  };

  const ramp = characters
    .map((character, index) => {
      draw(character, index);
      const x = (index % columns) * glyphWidth;
      const y = Math.floor(index / columns) * glyphHeight;
      const { data } = context.getImageData(x, y, glyphWidth, glyphHeight);
      let ink = 0;
      for (let pixel = 3; pixel < data.length; pixel += 4) ink += data[pixel];
      return { character, ink };
    })
    .sort((a, b) => a.ink - b.ink);

  const visible = ramp.filter((glyph) => glyph.ink > 0);
  const code = visible.filter((glyph) =>
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz<>/{}[];".includes(
      glyph.character,
    ),
  );
  const filler = code.length ? code : visible.length ? visible : ramp;
  context.clearRect(0, 0, canvas.width, canvas.height);
  [...ramp, ...filler].forEach(({ character }, index) =>
    draw(character, index),
  );

  const texture = new CanvasTexture(canvas);
  texture.name = "Signal glyph atlas";
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return {
    texture,
    grid: new Vector2(columns, canvas.height / glyphHeight),
    inset: new Vector2(0.5 / glyphWidth, 0.5 / glyphHeight),
    characters: ramp.map(({ character }) => character),
    rampLength: ramp.length,
    codeLength: filler.length,
  };
}

const atlases = new Map<
  string,
  { atlas: ReturnType<typeof createGlyphAtlas>; users: number }
>();

export function acquireGlyphAtlas(charset: string) {
  let entry = atlases.get(charset);
  if (!entry) {
    entry = { atlas: createGlyphAtlas(charset), users: 0 };
    atlases.set(charset, entry);
  }
  entry.users++;
  const current = entry;
  return {
    atlas: current.atlas,
    release() {
      if (--current.users > 0) return;
      current.atlas.texture.dispose();
      atlases.delete(charset);
    },
  };
}
