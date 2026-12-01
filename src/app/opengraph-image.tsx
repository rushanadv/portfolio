import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { avatarText } from "@/components/canvas/Avatar";
import { site } from "@/content/site";

export const alt = `SIGNAL portfolio by ${site.name}, with an ASCII portrait`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function portraitText() {
  try {
    const image = await readFile(
      join(process.cwd(), "public", site.avatar.image),
    );
    const columns = 64;
    const rows = 48;
    const pixels = await sharp(image)
      .rotate()
      .resize(columns, rows, { fit: "cover", position: "attention" })
      .greyscale()
      .removeAlpha()
      .raw()
      .toBuffer();
    const glyphs = " .:;+=xX#@";
    return Array.from({ length: rows }, (_, y) =>
      Array.from({ length: columns }, (_, x) => {
        const luma = pixels[y * columns + x] / 255;
        const edge = Math.max(
          0,
          1 - ((x / columns - 0.5) ** 2 + (y / rows - 0.5) ** 2) * 3.2,
        );
        return glyphs[Math.round(Math.max(0, luma - 0.09) * edge * 9)];
      }).join(""),
    ).join("\n");
  } catch {
    return avatarText;
  }
}

export default async function OpenGraphImage() {
  const [portrait, mono] = await Promise.all([
    portraitText(),
    readFile(join(process.cwd(), "public/fonts/JetBrainsMono-Regular.ttf")),
  ]);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#050607",
        color: "#eefafa",
        padding: 56,
        alignItems: "center",
        fontFamily: "JetBrains",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 610,
          gap: 18,
          zIndex: 1,
        }}
      >
        <span style={{ color: "#6cf6ff", fontSize: 24, letterSpacing: 8 }}>
          █ SIGNAL
        </span>
        <span
          style={{
            fontSize: site.name.length > 24 ? 46 : 66,
            lineHeight: 1.06,
            letterSpacing: -4,
          }}
        >
          {site.name}
        </span>
        <span
          style={{
            color: "#aab8ba",
            fontSize: 24,
            lineHeight: 1.4,
            maxWidth: 510,
          }}
        >
          {site.tagline}
        </span>
      </div>
      <pre
        style={{
          position: "absolute",
          right: 42,
          top: 44,
          margin: 0,
          color: "#6cf6ff",
          fontSize: 14,
          lineHeight: "11px",
        }}
      >
        {portrait}
      </pre>
    </div>,
    { ...size, fonts: [{ name: "JetBrains", data: mono }] },
  );
}
