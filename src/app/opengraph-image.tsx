import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { site } from "@/content/site";

export const alt = `${site.name} — ${site.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadPortraitDataUrl(): Promise<string | null> {
  try {
    const raw = await readFile(
      join(process.cwd(), "public", site.avatar.image),
    );
    const png = await sharp(raw)
      .rotate()
      .resize(360, 460, { fit: "cover", position: "attention" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchGoogleFontTtf(url: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(url, {
      headers: { "User-Agent": "Mozilla/4.0 (compatible; MSIE 8.0)" },
      signal: AbortSignal.timeout(1500),
    }).then((r) => (r.ok ? r.text() : ""));
    const match = css.match(/src:\s*url\(([^)]+\.ttf)\)/);
    if (!match?.[1]) return null;
    const res = await fetch(match[1], { signal: AbortSignal.timeout(1500) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const [portrait, mono, sansTtf, serifItalicTtf] = await Promise.all([
    loadPortraitDataUrl(),
    readFile(join(process.cwd(), "public/fonts/JetBrainsMono-Regular.ttf")),
    fetchGoogleFontTtf(
      "https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500",
    ),
    fetchGoogleFontTtf(
      "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@1",
    ),
  ]);

  const fonts: {
    name: string;
    data: ArrayBuffer | Buffer;
    style?: "normal" | "italic";
    weight?: 400 | 500;
  }[] = [{ name: "JetBrainsMono", data: mono, style: "normal", weight: 400 }];
  if (sansTtf) {
    fonts.push({
      name: "InterTight",
      data: sansTtf,
      style: "normal",
      weight: 500,
    });
  }
  if (serifItalicTtf) {
    fonts.push({
      name: "InstrumentSerif",
      data: serifItalicTtf,
      style: "italic",
      weight: 400,
    });
  }

  const sansFamily = sansTtf ? "InterTight" : "JetBrainsMono";
  const serifFamily = serifItalicTtf ? "InstrumentSerif" : sansFamily;
  const parts = site.name.split(" ");
  const first = parts[0] ?? site.name;
  const rest = parts.slice(1).join(" ");

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        background: "#0b0b0c",
        color: "#ece9e2",
        padding: "48px 56px",
        fontFamily: sansFamily,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: "JetBrainsMono",
          fontSize: 15,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "rgba(236, 233, 226, 0.62)",
          borderBottom: "1px solid rgba(236, 233, 226, 0.14)",
          paddingBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: "#ff4f1f",
            }}
          />
          <span style={{ color: "#ece9e2" }}>{site.initials}</span>
          <span>/ PORTFOLIO</span>
        </div>
        <span>{site.currentlyBuilding}</span>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 48,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            gap: 20,
          }}
        >
          <span
            style={{
              fontFamily: "JetBrainsMono",
              fontSize: 16,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#ff4f1f",
            }}
          >
            {site.role}
          </span>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              gap: 18,
              fontSize: 84,
              lineHeight: 0.9,
              letterSpacing: "-0.05em",
              fontWeight: 500,
            }}
          >
            <span>{first}</span>
            {rest ? (
              <span
                style={{
                  fontFamily: serifFamily,
                  fontStyle: "italic",
                  fontWeight: 400,
                  letterSpacing: "-0.02em",
                }}
              >
                {rest}
              </span>
            ) : null}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 22,
              lineHeight: 1.38,
              color: "rgba(236, 233, 226, 0.7)",
              maxWidth: 640,
            }}
          >
            {site.tagline}
          </p>
        </div>

        {portrait ? (
          <img
            src={portrait}
            width={280}
            height={360}
            alt=""
            style={{
              objectFit: "cover",
              borderRadius: 6,
              border: "1px solid rgba(236, 233, 226, 0.16)",
            }}
          />
        ) : null}
      </div>
    </div>,
    { ...size, fonts },
  );
}
