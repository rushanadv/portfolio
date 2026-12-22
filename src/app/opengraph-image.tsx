import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { site } from "@/content/site";

export const alt = `${site.name}: a portrait typeset from characters`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const columns = 104;
const rows = 58;
const glyphs = " .:-=+*#%@";

/** The portrait as rows of characters, in the photograph's own colours. */
async function portrait() {
  const file = await readFile(join(process.cwd(), "public", site.portrait));
  const pixels = await sharp(file)
    .extract({ left: 100, top: 40, width: 760, height: 820 })
    .resize(columns, rows, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer();
  return Array.from({ length: rows }, (_, y) =>
    Array.from({ length: columns }, (_, x) => {
      const i = (y * columns + x) * 3;
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const light = (r * 0.21 + g * 0.72 + b * 0.07) / 255;
      const glyph =
        glyphs[Math.min(9, Math.floor(Math.max(0, light - 0.1) * 13))];
      return { glyph, r, g, b };
    }),
  );
}

export default async function OpenGraphImage() {
  const [picture, mono] = await Promise.all([
    portrait(),
    readFile(join(process.cwd(), "public/fonts/JetBrainsMono-Regular.ttf")),
  ]);
  const width = 620 / columns;
  const height = 630 / rows;
  const svg = picture
    .flatMap((row, y) =>
      row.map(({ glyph, r, g, b }, x) => {
        const n = glyphs.indexOf(glyph) / 9;
        if (!n) return "";
        const w = width * (0.25 + n * 0.7);
        const h = height * (0.25 + n * 0.6);
        return `<rect x="${(x * width).toFixed(1)}" y="${(y * height).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="rgb(${r},${g},${b})"/>`;
      }),
    )
    .join("");
  const image = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="620" height="630">${svg}</svg>`,
    ),
  )
    .png()
    .toBuffer();
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#0b0a0d",
        color: "#f3efe9",
        fontFamily: "JetBrains",
      }}
    >
      <img
        alt=""
        src={`data:image/png;base64,${image.toString("base64")}`}
        width={620}
        height={630}
        style={{ position: "absolute", right: 0, top: 0 }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 56,
          width: 660,
        }}
      >
        <span style={{ fontSize: 96, lineHeight: 1, letterSpacing: -7 }}>
          {site.name}
        </span>
        <span style={{ fontSize: 30, lineHeight: 1.3, maxWidth: 500 }}>
          {site.headline}
        </span>
      </div>
    </div>,
    { ...size, fonts: [{ name: "JetBrains", data: mono }] },
  );
}
