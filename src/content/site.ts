import type { Theme } from "@/lib/themes";

export interface Project {
  slug: string;
  title: string;
  year: number;
  role: string;
  summary: string;
  stack: string[];
  links: { live: string; source: string };
  coverImage: string;
  accentTheme: Theme;
  coverVideo?: string;
  previewVideo?: string;
  caseStudy?: {
    problem?: string;
    process?: string;
    result?: string;
    images?: { src: string; alt: string }[];
  };
}

export type StackCategory = "frontend" | "3d" | "backend" | "tools";

export interface StackItem {
  name: string;
  category: StackCategory;
  mark?: string;
  level: "Learning" | "Working knowledge" | "Advanced";
}

export interface ExperienceBranch {
  label: string;
  date: string;
  summary: string;
  hash?: string;
}

export interface ExperienceItem {
  hash?: string;
  branches?: ExperienceBranch[];
  company: string;
  role: string;
  start: string;
  end: string;
  highlights: string[];
}

interface SiteContent {
  name: string;
  initials: string;
  role: string;
  tagline: string;
  bio: string;
  bioHighlights: string[];
  currentlyBuilding: string;
  location: string;
  email: string;
  timeZone: string;
  avatar: {
    model: string;
    image: string;
    depth: string;
    /** Optional contrast-boosted grayscale version of `image`, used for the glyph portrait. */
    detail?: string;
    /** Pupil centres in the portrait photo, as [x, y] fractions from the top-left corner. */
    eyeUv?: [[number, number], [number, number]];
    // Coordinates in the normalized, front-facing bust. Omit to use the defaults.
    eyeAnchors?: [[number, number, number], [number, number, number]];
  };
  hero: { headline: [string, string]; yearsBuilding: number | null };
  crashLog: [string, string, string];
  socials: { github: string; linkedin: string; x: string; resume: string };
  projects: Project[];
  stack: StackItem[];
  experience: ExperienceItem[];
}

// Replace the sample copy and add URLs or image paths when your assets are ready.
export const site: SiteContent = {
  name: "[Your Name]",
  initials: "YN",
  role: "[Your Role]",
  tagline: "Everything here is made of text, because I write it.",
  bio: "[Write a short introduction about what you build, what you enjoy working on, and what you’re exploring next.]",
  bioHighlights: ["what you build", "exploring next"],
  currentlyBuilding: "SIGNAL",
  location: "[Your Location]",
  email: "hello@example.com",
  timeZone: "Asia/Kolkata",
  avatar: {
    model: "/models/me.glb",
    image: "/img/me.jpg",
    depth: "/img/me-depth.png",
    detail: "/img/me-detail.png",
    eyeUv: [
      [0.419, 0.402],
      [0.586, 0.398],
    ],
  },
  hero: {
    headline: ["I build things", "that feel alive"],
    yearsBuilding: 3, // Placeholder. Set your own value, or null to leave it unspecified.
  },
  crashLog: [
    "FATAL 0xC0FFEE: too much talent in buffer",
    "portfolio.exe has stopped being humble",
    "rebooting in creative mode...",
  ],
  socials: { github: "", linkedin: "", x: "", resume: "" },
  projects: [
    {
      slug: "project-one",
      title: "[Project One]",
      year: 2026,
      role: "[Your project role]",
      summary:
        "[Describe what you built, who it helped, and what you shipped.]",
      stack: ["Next.js", "TypeScript"],
      links: { live: "", source: "" },
      coverImage: "",
      accentTheme: "ice",
      previewVideo: "/img/projects/channel-1-preview.mp4",
    },
    {
      slug: "project-two",
      title: "[Project Two]",
      year: 2025,
      role: "[Your project role]",
      summary: "[Describe the problem and one design or engineering decision.]",
      stack: ["Three.js", "GLSL"],
      links: { live: "", source: "" },
      coverImage: "",
      accentTheme: "amber",
      previewVideo: "/img/projects/channel-2-preview.mp4",
    },
    {
      slug: "project-three",
      title: "[Project Three]",
      year: 2025,
      role: "[Your project role]",
      summary: "[Describe your contribution and the result of the work.]",
      stack: ["React", "Tailwind CSS"],
      links: { live: "", source: "" },
      coverImage: "",
      accentTheme: "acid",
      previewVideo: "/img/projects/channel-3-preview.mp4",
    },
    {
      slug: "project-four",
      title: "[Project Four]",
      year: 2024,
      role: "[Your project role]",
      summary: "[Describe what changed through testing and iteration.]",
      stack: ["Node.js", "PostgreSQL"],
      links: { live: "", source: "" },
      coverImage: "",
      accentTheme: "blood",
      previewVideo: "/img/projects/channel-4-preview.mp4",
    },
  ],
  stack: [
    { name: "React", mark: "(*)", category: "frontend", level: "Advanced" },
    {
      name: "Next.js",
      mark: "N>",
      category: "frontend",
      level: "Working knowledge",
    },
    { name: "Three.js", mark: "/3", category: "3d", level: "Learning" },
    { name: "GLSL", mark: "{ }", category: "3d", level: "Learning" },
    {
      name: "Node.js",
      mark: "<N>",
      category: "backend",
      level: "Working knowledge",
    },
    {
      name: "PostgreSQL",
      mark: "|DB|",
      category: "backend",
      level: "Learning",
    },
    { name: "TypeScript", mark: "[TS]", category: "tools", level: "Advanced" },
    { name: "Git", mark: "o-o", category: "tools", level: "Working knowledge" },
  ],
  // List roles in chronological order. Projects attached to a role branch and merge locally.
  experience: [
    {
      company: "[Previous Team]",
      role: "[Previous Role]",
      start: "[Start Date]",
      end: "[End Date]",
      highlights: [
        "[Describe the first thing you shipped.]",
        "[Add a milestone or outcome.]",
      ],
      branches: [
        {
          label: "[Side Project]",
          date: "[Project Date]",
          summary: "[Describe a side project or freelance collaboration.]",
        },
      ],
    },
    {
      company: "[Current Team]",
      role: "[Current Role]",
      start: "[Start Date]",
      end: "Present",
      highlights: [
        "[Describe your contribution and its impact.]",
        "[Add a recent release or milestone.]",
      ],
    },
  ],
};
