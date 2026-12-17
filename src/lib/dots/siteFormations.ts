import { certificates } from "@/content/certificates";
import { hackathonCount, heroMetrics, site } from "@/content/site";
import type { WorkDotsMode } from "./config";
import { registerFormation, resolveFormation } from "./formations";

/**
 * Per-project spotlight presentation pick:
 * - DocsDrive & Vaani have clean iconic silhouettes (CRT monitor / 3D emerald hand)
 *   that read vividly as dark-sampled dot forms inside the bone spotlight.
 * - NyayLink & Sword History have dense/dark full-frame compositions, so clean
 *   display typography reads sharper on the disc.
 */
export const SPOTLIGHT_PROJECT_MODES: Record<string, "image" | "text"> = {
  docsdrive: "image",
  vaani: "image",
  nyaylink: "text",
  "sword-history": "text",
};

export function getSpotlightFormationId(
  slug: string,
  workMode: WorkDotsMode = "auto",
): string {
  const mode =
    workMode === "auto" ? (SPOTLIGHT_PROJECT_MODES[slug] ?? "text") : workMode;
  return mode === "image" ? `project-image:${slug}` : `project:${slug}`;
}

let registered = false;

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

function buildStackedCardsPoints(count: number) {
  const positions = new Float32Array(count * 4);
  const colors = new Uint8Array(count * 4);
  const rng = mulberry32(0x43455254);

  const cards = [
    {
      cx: -0.18,
      cy: -0.06,
      z: -0.12,
      angle: -0.14,
      w: 0.34,
      h: 0.24,
      alpha: 0.52,
    },
    {
      cx: -0.09,
      cy: 0.04,
      z: -0.06,
      angle: -0.07,
      w: 0.35,
      h: 0.245,
      alpha: 0.68,
    },
    { cx: 0.0, cy: -0.02, z: 0.0, angle: 0.02, w: 0.36, h: 0.25, alpha: 0.85 },
    { cx: 0.1, cy: 0.05, z: 0.06, angle: 0.08, w: 0.35, h: 0.245, alpha: 0.92 },
    { cx: 0.18, cy: -0.04, z: 0.12, angle: 0.14, w: 0.34, h: 0.24, alpha: 1.0 },
  ];

  const formCount = Math.floor(count * 0.78);
  const mask = count - 1;

  for (let i = 0; i < count; i++) {
    const slot = Math.imul(i, 2654435761) & mask;
    const p4 = slot * 4;
    const seed = 0.001 + rng() * 0.998;

    if (i < formCount) {
      const card = cards[i % cards.length];
      const onBorder = rng() < 0.72;
      let lx = 0;
      let ly = 0;
      if (onBorder) {
        const edge = Math.floor(rng() * 4);
        const u = rng() - 0.5;
        const thickness = (rng() - 0.5) * 0.016;
        if (edge === 0) {
          lx = u * card.w;
          ly = card.h * 0.5 + thickness;
        } else if (edge === 1) {
          lx = u * card.w;
          ly = -card.h * 0.5 + thickness;
        } else if (edge === 2) {
          lx = -card.w * 0.5 + thickness;
          ly = u * card.h;
        } else {
          lx = card.w * 0.5 + thickness;
          ly = u * card.h;
        }
      } else {
        // Subtle inner badge/seal line and soft interior fill.
        if (rng() < 0.32) {
          lx = -card.w * 0.32 + rng() * card.w * 0.55;
          ly = card.h * (rng() < 0.5 ? 0.14 : -0.14) + (rng() - 0.5) * 0.012;
        } else {
          lx = (rng() - 0.5) * card.w * 0.92;
          ly = (rng() - 0.5) * card.h * 0.92;
        }
      }

      const c = Math.cos(card.angle);
      const s = Math.sin(card.angle);
      positions[p4] = card.cx + lx * c - ly * s;
      positions[p4 + 1] = card.cy + lx * s + ly * c;
      positions[p4 + 2] = card.z + (rng() - 0.5) * 0.02;
      positions[p4 + 3] = seed;

      const bright = onBorder ? 1 : 0.42;
      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round(card.alpha * bright * 245);
    } else {
      const angle = rng() * Math.PI * 2;
      const rad = 0.28 + Math.pow(rng(), 0.7) * 0.65;
      positions[p4] = Math.cos(angle) * rad * 0.85;
      positions[p4 + 1] = Math.sin(angle) * rad * 0.65;
      positions[p4 + 2] = (rng() - 0.5) * 0.4;
      positions[p4 + 3] = seed;

      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round((0.03 + rng() * 0.06) * 255);
    }
  }

  return { positions, colors, aspect: 1.35, boneMix: 1 };
}

function buildRoboticsArmPoints(count: number) {
  const positions = new Float32Array(count * 4);
  const colors = new Uint8Array(count * 4);
  const rng = mulberry32(0x524f424f);

  const base = { x: -0.22, y: -0.34 };
  const shoulder = { x: -0.22, y: -0.22 };
  const elbow = { x: -0.02, y: 0.12 };
  const wrist = { x: 0.24, y: 0.06 };
  const jawTopA = { x: 0.3, y: 0.11 };
  const jawTopB = { x: 0.39, y: 0.09 };
  const jawBotA = { x: 0.3, y: 0.01 };
  const jawBotB = { x: 0.39, y: 0.03 };

  const segments = [
    { a: { x: -0.38, y: -0.38 }, b: { x: -0.06, y: -0.38 }, width: 0.045 },
    { a: { x: -0.34, y: -0.34 }, b: { x: -0.1, y: -0.34 }, width: 0.05 },
    { a: base, b: shoulder, width: 0.06 },
    { a: shoulder, b: elbow, width: 0.055 },
    { a: elbow, b: wrist, width: 0.044 },
    { a: wrist, b: jawTopA, width: 0.022 },
    { a: jawTopA, b: jawTopB, width: 0.018 },
    { a: wrist, b: jawBotA, width: 0.022 },
    { a: jawBotA, b: jawBotB, width: 0.018 },
  ];

  const joints = [
    { x: shoulder.x, y: shoulder.y, r: 0.075, z: 0.05 },
    { x: elbow.x, y: elbow.y, r: 0.062, z: 0.07 },
    { x: wrist.x, y: wrist.y, r: 0.045, z: 0.04 },
  ];

  const formCount = Math.floor(count * 0.78);
  const mask = count - 1;

  for (let i = 0; i < count; i++) {
    const slot = Math.imul(i, 2654435761) & mask;
    const p4 = slot * 4;
    const seed = 0.001 + rng() * 0.998;

    if (i < formCount) {
      if (rng() < 0.28) {
        const j = joints[Math.floor(rng() * joints.length)];
        const ang = rng() * Math.PI * 2;
        const ring =
          rng() < 0.72 ? j.r + (rng() - 0.5) * 0.014 : rng() * j.r * 0.5;
        positions[p4] = j.x + Math.cos(ang) * ring;
        positions[p4 + 1] = j.y + Math.sin(ang) * ring;
        positions[p4 + 2] = j.z + (rng() - 0.5) * 0.03;
      } else {
        const seg = segments[Math.floor(rng() * segments.length)];
        const t = rng();
        const dx = seg.b.x - seg.a.x;
        const dy = seg.b.y - seg.a.y;
        const len = Math.max(0.001, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        // Favor the structural rails so the silhouette reads sharply.
        const side =
          rng() < 0.65
            ? (rng() < 0.5 ? -1 : 1) * (0.38 + rng() * 0.14)
            : rng() - 0.5;
        const off = side * seg.width;
        positions[p4] = seg.a.x + dx * t + nx * off;
        positions[p4 + 1] = seg.a.y + dy * t + ny * off;
        positions[p4 + 2] = (rng() - 0.5) * 0.06;
      }
      positions[p4 + 3] = seed;
      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round((0.55 + rng() * 0.45) * 255);
    } else {
      const angle = rng() * Math.PI * 2;
      const rad = 0.28 + Math.pow(rng(), 0.7) * 0.68;
      positions[p4] = Math.cos(angle) * rad * 0.8;
      positions[p4 + 1] = Math.sin(angle) * rad * 0.7;
      positions[p4 + 2] = (rng() - 0.5) * 0.4;
      positions[p4 + 3] = seed;
      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round((0.03 + rng() * 0.06) * 255);
    }
  }

  return { positions, colors, aspect: 1.15, boneMix: 1 };
}

function buildContributionGridPoints(count: number) {
  const positions = new Float32Array(count * 4);
  const colors = new Uint8Array(count * 4);
  const rng = mulberry32(0x4f535347);

  const cols = 16;
  const rows = 7;
  const totalCells = cols * rows;
  // Deterministic abstract activity levels (pure geometric shape, no fake data).
  const levels = new Float32Array(totalCells);
  for (let c = 0; c < totalCells; c++) {
    const r = rng();
    levels[c] = r < 0.24 ? 0.22 : r < 0.55 ? 0.48 : r < 0.82 ? 0.76 : 1.0;
  }

  const formCount = Math.floor(count * 0.74);
  const mask = count - 1;
  const gridW = 0.88;
  const gridH = 0.64;
  const cellW = gridW / cols;
  const cellH = gridH / rows;

  for (let i = 0; i < count; i++) {
    const slot = Math.imul(i, 2654435761) & mask;
    const p4 = slot * 4;
    const seed = 0.001 + rng() * 0.998;

    if (i < formCount) {
      const cell = i % totalCells;
      const col = (cell / rows) | 0;
      const row = cell % rows;
      const level = levels[cell];

      const cx = -gridW * 0.5 + (col + 0.5) * cellW;
      const cy = gridH * 0.5 - (row + 0.5) * cellH;
      const lx = (rng() - 0.5) * cellW * 0.68;
      const ly = (rng() - 0.5) * cellH * 0.68;

      positions[p4] = cx + lx;
      positions[p4 + 1] = cy + ly;
      positions[p4 + 2] = (level - 0.4) * 0.14 + (rng() - 0.5) * 0.02;
      positions[p4 + 3] = seed;

      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round(level * 245);
    } else {
      const angle = rng() * Math.PI * 2;
      const rad = 0.32 + Math.pow(rng(), 0.7) * 0.66;
      positions[p4] = Math.cos(angle) * rad * 0.88;
      positions[p4 + 1] = Math.sin(angle) * rad * 0.62;
      positions[p4 + 2] = (rng() - 0.5) * 0.4;
      positions[p4 + 3] = seed;

      colors[p4] = 236;
      colors[p4 + 1] = 233;
      colors[p4 + 2] = 226;
      colors[p4 + 3] = Math.round((0.03 + rng() * 0.06) * 255);
    }
  }

  return { positions, colors, aspect: 2.0, boneMix: 1 };
}

/** Register all portfolio formations derived from src/content/site.ts and certificates. */
export function ensureSiteFormations() {
  if (registered) return;
  registered = true;

  registerFormation("portrait", {
    kind: "image",
    src: site.avatar.image,
    fit: "contain",
    pinGrid: true,
  });

  const formattedName = site.name.toUpperCase().split(/\s+/).join("\n");
  registerFormation("name", {
    voxel: true,
    kind: "text",
    text: formattedName,
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  registerFormation("stats", {
    voxel: true,
    kind: "text",
    text: heroMetrics.map(({ value }) => value).join(" / "),
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  const featured = site.projects.filter((p) => p.featured);
  for (const project of featured) {
    registerFormation(`project:${project.slug}`, {
      kind: "text",
      text: project.title,
      font: "sans",
      weight: 500,
      tracking: -0.04,
    });
    if (project.coverImage) {
      registerFormation(`project-image:${project.slug}`, {
        kind: "image",
        src: project.coverImage,
        fit: "contain",
        vignette: false,
        sampleMode:
          project.slug === "vaani" || project.slug === "docsdrive"
            ? "dark"
            : "bright",
      });
    }
  }

  registerFormation("project-index", {
    kind: "text",
    voxel: true,
    text: "WORK",
    font: "sans",
    weight: 700,
  });

  registerFormation("certificates", {
    voxel: true,
    kind: "points",
    build: buildStackedCardsPoints,
  });

  registerFormation("certificates-count", {
    voxel: true,
    kind: "text",
    text: String(certificates.length),
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  registerFormation("robotics", {
    voxel: true,
    kind: "points",
    build: buildRoboticsArmPoints,
  });

  registerFormation("opensource", {
    voxel: true,
    kind: "points",
    build: buildContributionGridPoints,
  });

  registerFormation("hackathons", {
    voxel: true,
    kind: "text",
    text: String(hackathonCount),
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  registerFormation("hello", {
    voxel: true,
    kind: "text",
    text: "hello",
    font: "sans",
    weight: 700,
    tracking: -0.03,
  });

  // Procedural spherical Fibonacci field for screensaver / easter eggs.
  registerFormation("field", {
    kind: "points",
    build: (count) => {
      const positions = new Float32Array(count * 4);
      const colors = new Uint8Array(count * 4);
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / Math.max(1, count - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const p4 = i * 4;
        positions[p4] = Math.cos(theta) * r * 0.42;
        positions[p4 + 1] = y * 0.42;
        positions[p4 + 2] = Math.sin(theta) * r * 0.25;
        positions[p4 + 3] =
          0.001 + (((i * 2654435761) >>> 0) / 4294967296) * 0.998;
        colors[p4] = 236;
        colors[p4 + 1] = 233;
        colors[p4 + 2] = 226;
        colors[p4 + 3] = 200;
      }
      return { positions, colors, aspect: 1, boneMix: 1 };
    },
  });
}

export function getSiteFormationIds(): string[] {
  ensureSiteFormations();
  const featured = site.projects.filter((p) => p.featured);
  return [
    "portrait",
    "name",
    "stats",
    ...featured.map((p) => getSpotlightFormationId(p.slug, "auto")),
    "project-index",
    "certificates",
    "robotics",
    "opensource",
    "hackathons",
    "hello",
  ];
}

const yieldFrame = () =>
  new Promise<void>((resolve) => {
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 60 });
    } else {
      setTimeout(resolve, 16);
    }
  });

/** Pre-resolve page formations gently across idle frames so startup TBT stays low. */
export async function preloadSiteFormations(size: number): Promise<void> {
  const ids = getSiteFormationIds();
  await new Promise<void>((resolve) => setTimeout(resolve, 120));
  for (const id of ids) {
    await resolveFormation(id, size);
    await yieldFrame();
  }
}
