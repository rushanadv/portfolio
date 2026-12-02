import type { Theme } from "@/lib/themes";

export interface Project {
  slug: string;
  featured?: boolean;
  title: string;
  year: number;
  role: string;
  summary: string;
  stack: string[];
  links: { live: string; source: string };
  coverImage: string;
  coverAlt?: string;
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
  hero: {
    headline: [string, string];
    monthsBuilding: number | null;
    projectCountFloor: number;
  };
  crashLog: [string, string, string];
  socials: { github: string; linkedin: string; x: string; resume: string };
  projects: Project[];
  stackComingSoon: boolean;
  stack: StackItem[];
  experience: ExperienceItem[];
}

// Replace the sample copy and add URLs or image paths when your assets are ready.
export const site: SiteContent = {
  name: "Rushan Advani",
  initials: "RA",
  role: "Student / Developer",
  tagline: "Everything here is made of text, because I write it.",
  bio: "I'm a student developer in Delhi NCR. I'm currently building NyayLink, which connects citizens with verified Bar Council advocates. I also built DocsDrive, which catches documentation that goes stale when code changes, and Vaani, a sign language learning experience.",
  bioHighlights: ["NyayLink", "DocsDrive", "Vaani", "shipping"],
  currentlyBuilding: "nyay.link",
  location: "Delhi NCR",
  email: "rushan.a26300@nst.rishihood.edu.in",
  timeZone: "Asia/Kolkata",
  avatar: {
    model: "/models/me.glb",
    image: "/img/me.webp",
    depth: "/img/me-depth.webp",
    detail: "/img/me-detail.webp",
    eyeUv: [
      [0.419, 0.402],
      [0.586, 0.398],
    ],
  },
  hero: {
    headline: ["I build things", "that feel alive"],
    monthsBuilding: 4,
    projectCountFloor: 10,
  },
  crashLog: [
    "FATAL 0xC0FFEE: too much talent in buffer",
    "portfolio.exe has stopped being humble",
    "rebooting in creative mode...",
  ],
  socials: {
    github: "https://github.com/rushanadv",
    linkedin: "",
    x: "",
    resume: "",
  },
  projects: [
    {
      slug: "docsdrive",
      featured: true,
      title: "DocsDrive",
      year: 2026,
      role: "Developer",
      summary:
        "A documentation integrity engine that finds docs made wrong by code changes in pull requests.",
      stack: ["Next.js"],
      links: { live: "https://www.docsdrive.tech/", source: "" },
      coverImage: "/img/projects/docsdrive.webp",
      coverAlt: "DocsDrive home page",
      accentTheme: "ice",
    },
    {
      slug: "vaani",
      featured: true,
      title: "Vaani",
      year: 2026,
      role: "Developer",
      summary:
        "A sign language learning experience with a guide called Mira, playable with your hand or your cursor.",
      stack: ["Web"],
      links: { live: "https://vaani-mu.vercel.app/", source: "" },
      coverImage: "/img/projects/vaani.webp",
      coverAlt: "Vaani home page",
      accentTheme: "amber",
    },
    {
      slug: "nyaylink",
      featured: true,
      title: "NyayLink",
      year: 2026,
      role: "Developer",
      summary:
        "A legal access platform connecting citizens to verified Bar Council advocates, with transparent fees and vernacular guidance.",
      stack: ["Next.js"],
      links: { live: "https://www.nyay.link/", source: "" },
      coverImage: "/img/projects/nyaylink.webp",
      coverAlt: "NyayLink home page",
      accentTheme: "acid",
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
  stackComingSoon: true,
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
  experience: [],
};

export const socialLinks = [
  { label: "GitHub", href: site.socials.github },
  { label: "LinkedIn", href: site.socials.linkedin },
  { label: "X", href: site.socials.x },
].filter(({ href }) => href);

export const aboutCopy = {
  headline: "Four months in. Ten-plus projects. Still shipping.",
  closer:
    "This site is the rest of the pitch. Everything on it is text, because I write it.",
  // TODO: Add verified project dates and chronology when available.
  buildLog: [
    {
      label: "project",
      slug: "docsdrive",
      message: "Catch stale documentation",
    },
    {
      label: "project",
      slug: "vaani",
      message: "Build a sign language learning experience",
    },
    {
      label: "now",
      slug: "nyaylink",
      message: "Connect citizens with verified advocates",
    },
  ],
};
