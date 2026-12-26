/** Where a shape sits. x is a fraction of half the viewport width; y and s are fractions of half its height. */
export interface Pose {
  x: number;
  y: number;
  s: number;
  /** Resting turn around the vertical axis, in radians. */
  r?: number;
}

export interface Scene {
  id: string;
  /** What stands in the picture: the portrait, the combat robot, nothing, or an object of liquid metal. */
  shape: string;
  /** The real thing, which shows when the visitor presses and holds. */
  screen?: string;
  ground: string;
  ink: string;
  /** Colours in the metal, from its shadows to its highlights. */
  lo: string;
  hi: string;
  wide: Pose;
  tall: Pose;
  /** File in /public/sound, played when the scene settles. */
  sound?: string;
  /** Its machine runs only as fast as `stage.throttle` says. */
  throttled?: boolean;
  /** How its object moves while the visitor looks at it. */
  stir?: "lift" | "glide" | "ring";
  /** Low-pass cutoff for the music, in Hz. */
  tone: number;
}

const night = {
  ground: "#0b0a0d",
  ink: "#f3efe9",
  lo: "#5d5a66",
  hi: "#f3efe9",
};
/** Pale and empty, so that the first thing anyone sees is a person. */
const mist = {
  ground: "#dcdcd8",
  ink: "#0b0a0d",
  lo: "#8f8f8b",
  hi: "#ffffff",
};

/** The choice of work: one screen, three objects. They share their ink, so the words hold still. */
const choice = {
  ink: "#fff1e0",
  lo: "#d98a63",
  hi: "#fff1e0",
  wide: { x: 0.6, y: -0.05, s: 0.87 },
  tall: { x: 0.24, y: 0.44, s: 0.29 },
  tone: 5000,
};

export const scenes: Scene[] = [
  {
    id: "hero",
    shape: "portrait",
    ...mist,
    wide: { x: 0, y: -0.2, s: 1.1 },
    tall: { x: 0, y: 0.18, s: 0.46 },
    tone: 20000,
  },
  {
    id: "about",
    shape: "portrait",
    ...night,
    ground: "#1a1210",
    wide: { x: 0.72, y: -0.62, s: 3.1 },
    tall: { x: 0.5, y: -0.1, s: 1.7 },
    tone: 900,
  },
  { ...choice, id: "choose", shape: "rocket", ground: "#a62c08", stir: "lift" },
  {
    id: "nyaylink",
    shape: "nyaylink",
    screen: "/img/projects/nyaylink-preview.webp",
    ground: "#1d0f06",
    ink: "#ffe8cb",
    lo: "#a34f16",
    hi: "#ffd48f",
    wide: { x: 0, y: 0.06, s: 0.92 },
    tall: { x: 0, y: 0.24, s: 0.46 },
    sound: "nyaylink",
    tone: 2600,
  },
  {
    id: "axlr8",
    shape: "sports-car",
    screen: "/img/projects/axlr8-hakone.webp",
    ground: "#ffc21c",
    ink: "#1c1503",
    lo: "#a06707",
    hi: "#1f1602",
    wide: { x: 0, y: 0.06, s: 1.05 },
    tall: { x: 0, y: 0.24, s: 0.45 },
    sound: "axlr8",
    tone: 8000,
  },
  {
    id: "sill",
    shape: "snow-globe",
    screen: "/img/projects/sill-northern-lights.webp",
    ground: "#2b1f4f",
    ink: "#ffe9c9",
    lo: "#8a6fd0",
    hi: "#ffd9a0",
    wide: { x: 0, y: 0.06, s: 0.72 },
    tall: { x: 0, y: 0.23, s: 0.35 },
    sound: "sill",
    tone: 3000,
  },
  {
    id: "sword-history",
    shape: "sword-history",
    screen: "/img/projects/sword-history-preview.webp",
    ground: "#8c0d16",
    ink: "#ffece3",
    lo: "#e2503f",
    hi: "#fff4ec",
    wide: { x: 0, y: 0.06, s: 1.2 },
    tall: { x: 0, y: 0.24, s: 0.46 },
    sound: "sword-history",
    tone: 1800,
  },
  {
    id: "docsdrive",
    shape: "docsdrive",
    screen: "/img/projects/docsdrive-preview.webp",
    ground: "#1530f0",
    ink: "#ffffff",
    lo: "#6f8bff",
    hi: "#ffffff",
    wide: { x: 0, y: 0.06, s: 0.86 },
    tall: { x: 0, y: 0.24, s: 0.43 },
    sound: "docsdrive",
    tone: 6000,
  },
  {
    id: "vaani",
    shape: "vaani",
    screen: "/img/projects/vaani-preview.webp",
    ground: "#b9f0da",
    ink: "#05281f",
    lo: "#2f9c7c",
    hi: "#05382b",
    wide: { x: 0, y: 0.06, s: 0.88 },
    tall: { x: 0, y: 0.24, s: 0.44 },
    sound: "vaani",
    tone: 9000,
  },
  {
    id: "gurukul-ai",
    shape: "gurukul-ai",
    screen: "/img/projects/gurukul-ai-home.webp",
    ground: "#030303",
    ink: "#f4f4f4",
    lo: "#4c4c4c",
    hi: "#ffffff",
    wide: { x: 0, y: 0.06, s: 1.05 },
    tall: { x: 0, y: 0.24, s: 0.45 },
    sound: "gurukul-ai",
    tone: 1100,
  },
  {
    id: "fasalniti",
    shape: "fasalsathi",
    screen: "/img/projects/fasalniti.webp",
    ground: "#cfe07a",
    ink: "#1a2606",
    lo: "#6d8416",
    hi: "#233307",
    wide: { x: 0, y: 0.06, s: 0.95 },
    tall: { x: 0, y: 0.24, s: 0.47 },
    sound: "fasalsathi",
    tone: 7000,
  },
  {
    id: "liferpg",
    shape: "liferpg",
    screen: "/img/projects/liferpg-preview.webp",
    ground: "#ff7fb0",
    ink: "#2a0416",
    lo: "#d12a72",
    hi: "#3a0620",
    wide: { x: 0, y: 0.06, s: 0.8 },
    tall: { x: 0, y: 0.24, s: 0.4 },
    sound: "liferpg",
    tone: 12000,
  },
  {
    id: "repo-vitals",
    shape: "repo-vitals",
    screen: "/img/projects/repo-vitals-codeaudit.webp",
    ground: "#0c3329",
    ink: "#d8ffea",
    lo: "#1f9a6b",
    hi: "#d8ffea",
    wide: { x: 0, y: 0.06, s: 0.84 },
    tall: { x: 0, y: 0.24, s: 0.42 },
    sound: "repo-vitals",
    tone: 1500,
  },
  {
    id: "commits",
    shape: "commits",
    ...night,
    lo: "#1d7a86",
    hi: "#8ff6ff",
    wide: { x: -0.04, y: -0.08, s: 1.3 },
    tall: { x: 0, y: 0.0, s: 0.46 },
    tone: 4000,
  },
  {
    id: "robotics",
    shape: "robot",
    ground: "#ffc21a",
    ink: "#15110a",
    lo: "#9a6a00",
    hi: "#15110a",
    wide: { x: 0, y: 0, s: 1.1 },
    tall: { x: 0, y: 0.05, s: 0.45 },
    tone: 5000,
  },
  {
    id: "line-follower",
    shape: "line-robot",
    ground: "#f4f3ef",
    ink: "#111013",
    lo: "#77747f",
    hi: "#111013",
    wide: { x: 0, y: 0.06, s: 0.88 },
    tall: { x: 0, y: 0.24, s: 0.44 },
    sound: "line-follower",
    tone: 8000,
  },
  {
    id: "robot-arm",
    shape: "robot-arm",
    ground: "#ff5226",
    ink: "#220801",
    lo: "#3f0d01",
    hi: "#1c0600",
    wide: { x: 0, y: 0.06, s: 1 },
    tall: { x: 0, y: 0.24, s: 0.44 },
    sound: "robot-arm",
    tone: 3500,
  },
  {
    id: "combat",
    shape: "robot",
    ground: "#0c0b0a",
    ink: "#ffc21a",
    lo: "#8a6400",
    hi: "#ffd65c",
    wide: { x: 0, y: 0.06, s: 0.9 },
    tall: { x: 0, y: 0.24, s: 0.42 },
    sound: "robot",
    tone: 1400,
  },
  {
    id: "duel",
    shape: "robot",
    ground: "#0c0b0a",
    ink: "#ffc21a",
    lo: "#8a6400",
    hi: "#ffd65c",
    // The left half, beside the video, or below it on phones.
    wide: { x: -0.34, y: 0.04, s: 0.62 },
    tall: { x: 0, y: -0.3, s: 0.24 },
    throttled: true,
    sound: "robot",
    tone: 1400,
  },
  {
    id: "proof",
    shape: "nothing",
    ground: "#f2f0ec",
    ink: "#141316",
    lo: "#c9c5bd",
    hi: "#a7a29a",
    wide: { x: 0, y: 0, s: 1 },
    tall: { x: 0, y: 0, s: 1 },
    tone: 9000,
  },
  {
    id: "contact",
    shape: "portrait",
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
    ground: "#0b5563",
    lo: "#5fa9b5",
  },
  {
    ...choice,
    id: "choose-hackathon",
    shape: "alarm-clock",
    stir: "ring",
    ground: "#5a1a6e",
    lo: "#b27cc6",
    wide: { x: 0.64, y: 0, s: 0.8 },
  },
  // The song station lies over any page. Its two songs have their own colours.
  ...[
    { id: "song-late", ground: "#1c100b" },
    { id: "song-guest", ground: "#062a1b" },
  ].map(({ id, ground }) => ({
    id,
    shape: "portrait",
    ...night,
    ground,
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
