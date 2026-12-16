import { site } from "@/content/site";
import { registerFormation, resolveFormation } from "./formations";

let registered = false;

/** Register all portfolio formations derived from src/content/site.ts. */
export function ensureSiteFormations() {
  if (registered) return;
  registered = true;

  registerFormation("portrait", {
    kind: "image",
    src: site.avatar.image,
    fit: "contain",
    vignette: true,
  });

  const formattedName = site.name.toUpperCase().split(/\s+/).join("\n");
  registerFormation("name", {
    kind: "text",
    text: formattedName,
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  const monthsLabel =
    site.hero.monthsBuilding !== null
      ? `${site.hero.monthsBuilding} MOS\n`
      : "";
  registerFormation("stats", {
    kind: "text",
    text: `${monthsLabel}${site.hero.projectCountFloor}+ BUILT`,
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
      });
    }
  }

  const hackathonCount = site.projects.filter(
    (p) => p.origin?.kind === "hackathon",
  ).length;
  registerFormation("hackathons", {
    kind: "text",
    text: `${hackathonCount}\nHACKATHONS`,
    font: "sans",
    weight: 600,
    tracking: -0.04,
  });

  registerFormation("hello", {
    kind: "text",
    text: "hello",
    font: "serif",
    weight: 400,
    italic: true,
    tracking: -0.03,
  });

  // Procedural spherical Fibonacci field for testing/easter eggs via `dots.morphTo("field")`.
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
    ...featured.map((p) => `project:${p.slug}`),
    "hackathons",
    "hello",
  ];
}

/** Pre-resolve the main page formations for the current tier so scroll morphs never stall. */
export async function preloadSiteFormations(size: number): Promise<void> {
  const ids = getSiteFormationIds();
  await Promise.all(ids.map((id) => resolveFormation(id, size)));
}
