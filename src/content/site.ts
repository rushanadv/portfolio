import type { Theme } from "@/lib/themes";

export interface ProjectOrigin {
  kind: "startup" | "personal" | "hackathon" | "event";
  label: string;
  detail?: string;
}

export interface Project {
  slug: string;
  featured?: boolean;
  origin?: ProjectOrigin;
  title: string;
  year: number;
  role: string;
  summary: string;
  stack: string[];
  links: { live: string; source: string };
  coverImage: string;
  coverAlt?: string;
  previewImage?: string;
  previewAlt?: string;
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
  bio: "I'm a student developer. I'm currently building NyayLink, which connects citizens with verified Bar Council advocates. I also built DocsDrive, which catches documentation that goes stale when code changes, and Vaani, a sign language learning experience.",
  bioHighlights: ["NyayLink", "DocsDrive", "Vaani", "shipping"],
  currentlyBuilding: "nyay.link",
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
      origin: {
        kind: "event",
        label: "HACKTOBERFEST",
        detail: "built for Hacktoberfest",
      },
      year: 2026,
      role: "Developer",
      summary:
        "A documentation integrity engine that finds docs made wrong by code changes in pull requests.",
      stack: ["Next.js"],
      links: { live: "https://www.docsdrive.tech/", source: "" },
      coverImage: "/img/projects/docsdrive.webp",
      coverAlt: "DocsDrive home page",
      previewImage: "/img/projects/docsdrive-preview.webp",
      previewAlt: "DocsDrive 3D workstation",
      accentTheme: "ice",
    },
    {
      slug: "vaani",
      featured: true,
      title: "Vaani",
      origin: {
        kind: "hackathon",
        label: "CAFFEINE & CODE",
        detail: "hackathon build",
      },
      year: 2026,
      role: "Developer",
      summary:
        "A sign language learning experience with a guide called Mira, playable with your hand or your cursor.",
      stack: ["Web"],
      links: { live: "https://vaani-mu.vercel.app/learn", source: "" },
      coverImage: "/img/projects/vaani.webp",
      coverAlt: "Vaani home page",
      previewImage: "/img/projects/vaani-preview.webp",
      previewAlt: "Vaani learn page",
      accentTheme: "amber",
    },
    {
      slug: "nyaylink",
      featured: true,
      title: "NyayLink",
      origin: {
        kind: "startup",
        label: "STARTUP",
        detail: "founder-built · live",
      },
      year: 2026,
      role: "Developer",
      summary:
        "India’s legal access platform for plain-language guidance, multilingual intake and an advocate directory with upfront fees. Booking is currently a demo.",
      stack: ["Next.js"],
      links: { live: "https://www.nyay.link/", source: "" },
      coverImage: "/img/projects/nyaylink.webp",
      coverAlt: "NyayLink home page",
      previewImage: "/img/projects/nyaylink-preview.webp",
      previewAlt:
        "NyayLink home page with the headline “Justice Made Accessible.”",
      accentTheme: "acid",
    },
    {
      slug: "sword-history",
      featured: true,
      title: "Sword History",
      origin: {
        kind: "personal",
        label: "PERSONAL PROJECT",
        detail: "built for the love of it",
      },
      year: 2026,
      role: "Developer",
      summary:
        "An illustrated history of the sword, told through fifteen blades spanning five thousand years.",
      stack: ["Three.js"],
      links: { live: "https://sword-history.vercel.app/", source: "" },
      coverImage: "/img/projects/sword-history.webp",
      coverAlt: "Sword History landing page: the Armoury",
      previewImage: "/img/projects/sword-history-preview.webp",
      previewAlt: "Sword History blade rack",
      accentTheme: "blood",
    },
    {
      slug: "gurukul-ai",
      featured: true,
      title: "GuruKul AI",
      year: 2026,
      origin: {
        kind: "hackathon",
        label: "PRAYAS TECH",
        detail: "Plaksha University · team HeisenBugs",
      },
      role: "Developer",
      summary:
        "Turns a syllabus into a map of topics, linked by what to learn first.",
      stack: [
        "React",
        "TypeScript",
        "Vite",
        "Tailwind",
        "Framer Motion",
        "WebGL",
      ],
      links: {
        live: "https://guru-kul-ai.vercel.app/",
        source: "https://github.com/rushanadv/plaksha",
      },
      coverImage: "/img/projects/gurukul-ai-preview.webp",
      coverAlt:
        "GuruKul AI home page with the headline “Knowledge has gravity.”",
      accentTheme: "ice",
      caseStudy: {
        problem:
          "A syllabus is handed out once and never revisited, and AI answers arrive without a visible source.",
        process:
          "Topics are nodes and prerequisites are edges; progress lights the map up. A light trace runs from a question back to the topic it comes from before the answer appears. Built in a 24-hour round with a cinematic scroll landing, a 36-topic graph, a node inspector and preset question traces.",
        result:
          "A working prototype. The answers are a designed demo; retrieval with a real model is the next step.",
      },
    },
    {
      slug: "fasalsathi",
      featured: true,
      title: "FasalSathi × FasalNiti",
      year: 2026,
      origin: {
        kind: "hackathon",
        label: "SEVA FIRST 2026",
        detail: "DTU · team Kisaan",
      },
      role: "Developer & Presentation Lead",
      summary:
        "Crop advice that remembers the farm, and a calculator for what the farmer takes home after costs.",
      stack: ["Next.js", "React", "TypeScript", "Tailwind", "Three.js", "GSAP"],
      links: {
        live: "https://prototype-fasalniti.vercel.app/",
        source: "https://github.com/rushanadv/fasalniti",
      },
      coverImage: "/img/projects/fasalsathi-preview.webp",
      coverAlt:
        "FasalSathi × FasalNiti home page with the headline “Every Harvest Begins With a Seed.”",
      accentTheme: "acid",
      caseStudy: {
        problem:
          "Farmers lose margin twice: to guesswork while growing, and to freight, grading, handling and storage when selling. The highest quoted price is often not the highest profit.",
        process:
          "FasalSathi keeps a crop memory (soil, stage, weather, pest history) for stage-specific advice. FasalNiti ranks buyers by net return instead of headline price, with a tested net-return calculator. Voice access by phone call is proposed.",
        result:
          "In an illustrative 20-quintal example, the buyer quoting ₹250 less per quintal still leaves ₹600 more after costs. A 75-day pilot is proposed, not yet run.",
      },
    },
    {
      slug: "liferpg",
      featured: true,
      title: "LifeRPG",
      year: 2026,
      origin: {
        kind: "hackathon",
        label: "TECH ZEPHYR 4.0",
        detail: "IIT Bhubaneswar · 24 hours",
      },
      role: "Team member", // TODO: Replace with confirmed role.
      summary:
        "A habit and task app where real-life actions level up your character.",
      stack: ["Next.js", "React", "Tailwind", "FastAPI", "Supabase"],
      links: {
        live: "https://life-rpg-jade.vercel.app/",
        source: "https://github.com/DakshSingh-GitHub/life-rpg",
      },
      coverImage: "/img/projects/liferpg-preview.webp",
      coverAlt:
        "LifeRPG home page with the headline “Turn Daily Habits Into An Epic RPG Adventure.”",
      accentTheme: "amber",
      caseStudy: {
        problem:
          "To-do lists feel like chores because the reward always comes later.",
        process:
          "Four attributes, a quadratic XP curve, streak multipliers, an AI questline generator with a fallback, a loot shop for your own real-life rewards, guilds and boss raids, installable as a web app.",
        result:
          "Built full-stack in 24 hours with auth and row-level security on Supabase.",
      },
    },
    {
      slug: "repo-vitals",
      featured: true,
      title: "repo-vitals",
      year: 2026,
      origin: {
        kind: "hackathon",
        label: "ZERO DEPENDENCY",
        detail: "72 hours · no third-party packages",
      },
      role: "Team member", // TODO: Replace with confirmed role.
      summary:
        "Six repository health tools in one C++ binary, with no third-party libraries.",
      stack: ["C++17", "CLI"],
      links: {
        live: "",
        source: "https://github.com/DakshSingh-GitHub/envidff",
      },
      coverImage: "/img/projects/repo-vitals.webp",
      coverAlt:
        "Title card for repo-vitals listing its six command-line tools.",
      accentTheme: "blood",
      caseStudy: {
        problem:
          "Checking a repo's health usually means downloading half the internet first.",
        process:
          "cfgcheck, codeaudit, dupfinder, envdiff, envlint and leakdog in a single multi-call binary. Duplicates are found by size, then a 4 KB hash, then full SHA-256, with SHA-256 written by hand. Runs as an interactive menu or in CI on macOS, Linux and Windows.",
        result:
          "Shipped inside a hackathon where the dependency manifest had to be empty.",
      },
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
      label: "project",
      slug: "sword-history",
      message: "Five thousand years, fifteen blades",
    },
    {
      label: "now",
      slug: "nyaylink",
      message: "Connect citizens with verified advocates",
    },
  ],
};
