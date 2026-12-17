import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";
import type { Project } from "@/content/site";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an editorial 16:10 poster graphic on an HTML5 canvas for projects
 * without cover screenshots so they read intentionally next to real captures.
 */
export function drawProjectPosterCanvas(
  canvas: HTMLCanvasElement,
  project: Project,
  index: number,
  total: number,
) {
  const w = 1280;
  const h = 800;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background field matching v4 dark ink grammar.
  const grad = ctx.createRadialGradient(
    w * 0.72,
    h * 0.34,
    40,
    w * 0.5,
    h * 0.5,
    w * 0.85,
  );
  grad.addColorStop(0, "#17171a");
  grad.addColorStop(1, "#0b0b0c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural frame.
  ctx.strokeStyle = "rgba(236, 233, 226, 0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Dot-grid motif in the accent colour (#ff4f1f) & bone (#ece9e2).
  const rng = mulberry32(hashSeed(project.slug));
  const cols = 14;
  const rows = 8;
  const gx0 = w * 0.56;
  const gy0 = h * 0.18;
  const cw = 34;
  const ch = 34;
  const activeNodes: Array<{ x: number; y: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = gx0 + c * cw;
      const py = gy0 + r * ch;
      const hit = rng() > 0.62;
      if (hit) {
        const accent = rng() > 0.58;
        ctx.fillStyle = accent
          ? "rgba(255, 79, 31, 0.9)"
          : "rgba(236, 233, 226, 0.72)";
        const rad = accent ? 4.4 : 3.0;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
        if (activeNodes.length < 18) activeNodes.push({ x: px, y: py });
      } else {
        ctx.fillStyle = "rgba(236, 233, 226, 0.14)";
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle relational trace lines across highlighted dot nodes.
  ctx.strokeStyle = "rgba(255, 79, 31, 0.22)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let i = 1; i < activeNodes.length; i += 2) {
    ctx.moveTo(activeNodes[i - 1].x, activeNodes[i - 1].y);
    ctx.lineTo(activeNodes[i].x, activeNodes[i].y);
  }
  ctx.stroke();

  const sansFont =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--sans")
      .trim() || "sans-serif";
  const monoFont =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--mono")
      .trim() || "monospace";

  const idxLabel = String(index + 1).padStart(2, "0");
  const totalLabel = String(total).padStart(2, "0");
  const origin = project.origin?.label ?? "PROJECT";

  // Top metadata rule.
  ctx.fillStyle = "#ff4f1f";
  ctx.font = `500 22px ${monoFont}`;
  ctx.fillText(`${idxLabel} / ${totalLabel}`, 80, 108);

  ctx.fillStyle = "rgba(236, 233, 226, 0.68)";
  ctx.font = `500 20px ${monoFont}`;
  ctx.fillText(`·  ${origin}  ·  ${project.year}`, 196, 108);

  // Huge project title.
  ctx.fillStyle = "#ece9e2";
  const maxTitleW = w - 160;
  let titleSize = 128;
  ctx.font = `600 ${titleSize}px ${sansFont}`;
  if (
    ctx.measureText(project.title).width > maxTitleW &&
    project.title.length > 12
  ) {
    titleSize = 98;
  }
  ctx.font = `600 ${titleSize}px ${sansFont}`;
  const titleLines = wrapLines(ctx, project.title, maxTitleW, 2);
  let ty = 320;
  for (const line of titleLines) {
    ctx.fillText(line, 80, ty);
    ty += titleSize * 0.96;
  }

  // Concise project summary line under title.
  ctx.fillStyle = "rgba(236, 233, 226, 0.82)";
  ctx.font = `400 28px ${sansFont}`;
  const summaryLines = wrapLines(ctx, project.summary, w * 0.62, 2);
  let sy = ty + 32;
  for (const line of summaryLines) {
    ctx.fillText(line, 80, sy);
    sy += 38;
  }

  // Bottom divider & role + stack strip.
  ctx.strokeStyle = "rgba(236, 233, 226, 0.16)";
  ctx.beginPath();
  ctx.moveTo(80, h - 134);
  ctx.lineTo(w - 80, h - 134);
  ctx.stroke();

  const stackText = project.stack.slice(0, 4).join("  ·  ");
  ctx.fillStyle = "rgba(236, 233, 226, 0.72)";
  ctx.font = `500 21px ${monoFont}`;
  ctx.fillText(`${project.role.toUpperCase()}  —  ${stackText}`, 80, h - 82);
}

/** Creates a managed Three.js CanvasTexture for a coverless project. */
export function createProjectPosterTexture(
  project: Project,
  index: number,
  total: number,
): { texture: CanvasTexture; redraw: () => void } {
  const canvas = document.createElement("canvas");
  const draw = () => drawProjectPosterCanvas(canvas, project, index, total);
  draw();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const redraw = () => {
    draw();
    texture.needsUpdate = true;
  };
  return { texture, redraw };
}
