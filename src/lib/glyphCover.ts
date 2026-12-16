import type { Project } from "@/content/site";
import { themes } from "./themes";

export function glyphCoverPath(slug: string) {
  return `/project-covers/${encodeURIComponent(slug)}.svg`;
}

function xml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderGlyphCover(project: Project) {
  const { phosphor, glow } = themes[project.accentTheme];
  const title = project.title.toUpperCase();
  const lines =
    title.length > 17
      ? title.split(" × ").map((line, i) => (i ? `× ${line}` : line))
      : [title];
  const size = Math.min(
    125,
    860 / (Math.max(...lines.map((line) => line.length)) * 0.66),
  );
  const origin = xml(project.origin?.label ?? "SIGNAL");
  const letters = lines
    .map(
      (line, i) =>
        `<text y="${326 + (i - (lines.length - 1) / 2) * size * 1.08}">${xml(line)}</text>`,
    )
    .join("");
  const glyphs = ["#", "0", "+", "=", "1", ":", "/", "%"];
  const tiles = Array.from(
    { length: 30 },
    (_, i) =>
      `<text x="${(i % 6) * 10}" y="${Math.floor(i / 6) * 12 + 9}" opacity="${i % 5 === 0 ? 0.48 : 0.9}">${glyphs[(i * 13 + project.slug.length) % glyphs.length]}</text>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="680" viewBox="0 0 1000 680">
<title>${xml(project.title)}</title>
<defs>
  <radialGradient id="light"><stop stop-color="${glow}" stop-opacity=".19"/><stop offset="1" stop-color="#050607" stop-opacity="0"/></radialGradient>
  <pattern id="code" width="60" height="60" patternUnits="userSpaceOnUse" fill="${phosphor}" font-family="monospace" font-size="13">${tiles}</pattern>
  <pattern id="scan" width="4" height="5" patternUnits="userSpaceOnUse"><path d="M0 0h4" stroke="${phosphor}" opacity=".1"/></pattern>
  <mask id="title"><g fill="white" font-family="sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" transform="translate(500)" dominant-baseline="middle">${letters}</g></mask>
</defs>
<path fill="#050607" d="M0 0h1000v680H0z"/>
<path fill="url(#light)" d="M0 0h1000v680H0z"/>
<path fill="url(#scan)" d="M0 0h1000v680H0z"/>
<rect x="34" y="34" width="932" height="612" fill="none" stroke="${phosphor}" stroke-opacity=".29"/>
<rect width="1000" height="680" fill="${glow}" opacity=".26" mask="url(#title)"/>
<rect width="1000" height="680" fill="url(#code)" mask="url(#title)"/>
<text x="500" y="505" fill="${phosphor}" font-family="monospace" font-size="23" text-anchor="middle" letter-spacing="5">${origin}</text>
</svg>`;
}
