/** Where a shape sits. x is a fraction of half the viewport width; y and s are fractions of half its height. */
export interface Pose {
  x: number;
  y: number;
  s: number;
  /** Lean in the plane of the screen, in radians. */
  r?: number;
}

export interface Scene {
  id: string;
  /** What stands in the picture: the portrait, nothing, or a sculpture. */
  shape: string;
  /** A ring of liquid goes around the person. */
  halo?: boolean;
  /** The real thing, which lights the sculpture, and shows when the visitor presses and holds. */
  screen?: string;
  ground: string;
  ink: string;
  wide: Pose;
  tall: Pose;
  /** How the sculpture is turned towards the visitor, and tipped. */
  yaw?: number;
  tip?: number;
  /** Where the words of a project stand. */
  plan?: "middle" | "right" | "left";
  /** File in /public/sound, played when the scene settles. */
  sound?: string;
  /** Its machine runs only as fast as `stage.throttle` says. */
  throttled?: boolean;
  /** How its object moves while the visitor looks at it. */
  stir?: "lift" | "glide";
  /** Low-pass cutoff for the music, in Hz. */
  tone: number;
}

/** The whole site is black, white and one red. Other colours come only from the work itself. */
export const night = { ground: "#0c0c0e", ink: "#f0f0ee" };
export const pale = { ground: "#dcdddc", ink: "#0c0c0e" };
export const red = { ground: "#d3170a", ink: "#ffffff" };

/** The choice of work: one screen, three objects. They share their ink, so the words hold still. */
const choice = {
  ...pale,
  wide: { x: 0.5, y: -0.02, s: 0.86, r: -0.3 },
  tall: { x: 0.3, y: 0.46, s: 0.3, r: -0.3 },
  tone: 5000,
};
/** Small screens have one place for every project: above its words. */
const shelf = (s: number, r?: number): Pose => ({
  x: 0,
  y: 0.13,
  s: s * 0.86,
  r,
});

export const scenes: Scene[] = [
  {
    id: "hero",
    shape: "portrait",
    halo: true,
    ...pale,
    wide: { x: 0, y: -0.14, s: 1.0 },
    tall: { x: 0, y: 0.12, s: 0.5 },
    tone: 20000,
  },
  {
    id: "about",
    shape: "portrait",
    ...night,
    wide: { x: 0.72, y: -0.62, s: 3.1 },
    tall: { x: 0.5, y: -0.1, s: 1.7 },
    tone: 900,
  },
  { ...choice, id: "choose", shape: "rocket", stir: "lift", yaw: 0.5 },
  {
    id: "nyaylink",
    shape: "nyaylink",
    screen: "/img/projects/nyaylink-preview.webp",
    ...night,
    plan: "middle",
    wide: { x: 0, y: 0.04, s: 0.86 },
    tall: shelf(0.45),
    yaw: 0.35,
    tip: 0.12,
    sound: "nyaylink",
    tone: 2600,
  },
  {
    id: "axlr8",
    shape: "sports-car",
    screen: "/img/projects/axlr8-hakone.webp",
    ...pale,
    plan: "right",
    wide: { x: 0.26, y: 0.08, s: 1.12 },
    tall: shelf(0.46),
    yaw: 2.5,
    tip: 0.17,
    sound: "axlr8",
    tone: 8000,
  },
  {
    id: "sill",
    shape: "snow-globe",
    screen: "/img/projects/sill-northern-lights.webp",
    ...night,
    plan: "left",
    wide: { x: -0.4, y: -0.02, s: 0.84 },
    tall: shelf(0.38),
    yaw: 0.2,
    tip: 0.13,
    sound: "sill",
    tone: 3000,
  },
  {
    id: "sword-history",
    shape: "sword-history",
    screen: "/img/projects/sword-history-preview.webp",
    ...pale,
    plan: "middle",
    wide: { x: 0, y: 0.04, s: 1.28, r: -0.95 },
    tall: shelf(0.5, -0.7),
    yaw: 0.45,
    sound: "sword-history",
    tone: 1800,
  },
  {
    id: "docsdrive",
    shape: "docsdrive",
    screen: "/img/projects/docsdrive-preview.webp",
    ...night,
    plan: "right",
    wide: { x: 0.57, y: 0.05, s: 0.78 },
    tall: shelf(0.42),
    yaw: 0.4,
    tip: 0.3,
    sound: "docsdrive",
    tone: 6000,
  },
  {
    id: "vaani",
    shape: "vaani",
    screen: "/img/projects/vaani-preview.webp",
    ...pale,
    plan: "left",
    wide: { x: -0.4, y: -0.1, s: 0.98 },
    tall: shelf(0.42),
    yaw: 0.3,
    sound: "vaani",
    tone: 9000,
  },
  {
    id: "gurukul-ai",
    shape: "gurukul-ai",
    screen: "/img/projects/gurukul-ai-home.webp",
    ...night,
    plan: "right",
    wide: { x: 0.44, y: 0.06, s: 0.98 },
    tall: shelf(0.46),
    yaw: 0.2,
    tip: 0.1,
    sound: "gurukul-ai",
    tone: 1100,
  },
  {
    id: "fasalniti",
    shape: "fasalsathi",
    screen: "/img/projects/fasalniti.webp",
    ...pale,
    plan: "middle",
    wide: { x: 0, y: -0.02, s: 1.04 },
    tall: shelf(0.44),
    yaw: 0.3,
    sound: "fasalsathi",
    tone: 7000,
  },
  {
    id: "liferpg",
    shape: "liferpg",
    screen: "/img/projects/liferpg-preview.webp",
    ...night,
    plan: "left",
    wide: { x: -0.42, y: -0.04, s: 0.98 },
    tall: shelf(0.38),
    yaw: 0.16,
    tip: 0.08,
    sound: "liferpg",
    tone: 12000,
  },
  {
    id: "repo-vitals",
    shape: "repo-vitals",
    screen: "/img/projects/repo-vitals-codeaudit.webp",
    ...pale,
    plan: "right",
    wide: { x: 0.42, y: -0.03, s: 0.94 },
    tall: shelf(0.42),
    yaw: 0.25,
    sound: "repo-vitals",
    tone: 1500,
  },
  {
    id: "commits",
    shape: "commits",
    ...night,
    wide: { x: -0.03, y: -0.02, s: 1.34 },
    tall: { x: 0, y: 0, s: 0.42 },
    yaw: -0.42,
    tip: 0.36,
    tone: 4000,
  },
  {
    id: "robotics",
    shape: "robot",
    ...red,
    ink: "#0c0c0e",
    wide: { x: -0.04, y: 0.06, s: 1.04 },
    tall: { x: 0, y: 0.05, s: 0.45 },
    yaw: 3.75,
    tip: 0.32,
    tone: 5000,
  },
  {
    id: "line-follower",
    shape: "line-robot",
    ...pale,
    plan: "right",
    wide: { x: 0.36, y: 0.08, s: 0.98 },
    tall: shelf(0.5),
    yaw: -0.55,
    tip: 0.36,
    sound: "line-follower",
    tone: 8000,
  },
  {
    id: "robot-arm",
    shape: "robot-arm",
    ...night,
    plan: "left",
    wide: { x: -0.4, y: 0.02, s: 0.78 },
    tall: shelf(0.36),
    yaw: 0.35,
    tip: 0.16,
    sound: "robot-arm",
    tone: 3500,
  },
  {
    id: "combat",
    shape: "robot",
    ...pale,
    plan: "middle",
    wide: { x: 0, y: 0.04, s: 0.96 },
    tall: shelf(0.42),
    yaw: 3.65,
    tip: 0.3,
    sound: "robot",
    tone: 1400,
  },
  {
    id: "duel",
    shape: "robot",
    ...night,
    // The left half, beside the video, or below it on phones.
    wide: { x: -0.34, y: 0.04, s: 0.62 },
    tall: { x: 0, y: -0.37, s: 0.24 },
    yaw: 3.75,
    tip: 0.3,
    throttled: true,
    sound: "robot",
    tone: 1400,
  },
  {
    id: "proof",
    shape: "nothing",
    ...pale,
    wide: { x: 0, y: 0, s: 1 },
    tall: { x: 0, y: 0, s: 1 },
    tone: 9000,
  },
  {
    id: "contact",
    shape: "portrait",
    halo: true,
    ...night,
    wide: { x: 0.48, y: -0.07, s: 0.94 },
    tall: { x: 0, y: 0.5, s: 0.42 },
    tone: 20000,
  },
  // Pointing at the other two kinds of work swaps these in for "choose".
  {
    ...choice,
    id: "choose-personal",
    shape: "paper-plane",
    stir: "glide",
    wide: { x: 0.5, y: 0.02, s: 0.8, r: 0.1 },
    tall: { x: 0.3, y: 0.46, s: 0.3 },
    yaw: -0.85,
    tip: 0.5,
  },
  {
    ...choice,
    id: "choose-hackathon",
    shape: "alarm-clock",
    wide: { x: 0.5, y: 0, s: 0.84 },
    tall: { x: 0.3, y: 0.46, s: 0.3 },
    yaw: -0.4,
  },
  // The song station lies over any page.
  ...["song-late", "song-guest"].map((id) => ({
    id,
    shape: "portrait",
    ...night,
    wide: { x: 0.46, y: -0.02, s: 1 },
    tall: { x: 0, y: 0.36, s: 0.52 },
    tone: 20000,
  })),
];

export const sceneIndex = (id: string) =>
  Math.max(
    0,
    scenes.findIndex((scene) => scene.id === id),
  );

/** The scenes that can stand in for "choose". */
export const kinds = scenes.flatMap(({ id }, i) =>
  id.startsWith("choose-") ? [i] : [],
);
