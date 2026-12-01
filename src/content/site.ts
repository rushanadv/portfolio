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
}

export interface StackItem {
  name: string;
  category: string;
  level: "Learning" | "Working knowledge" | "Advanced";
}

export interface ExperienceItem {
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
  location: string;
  email: string;
  timeZone: string;
  avatar: {
    model: string;
    image: string;
    depth: string;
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
  location: "[Your Location]",
  email: "hello@example.com",
  timeZone: "Asia/Kolkata",
  avatar: {
    model: "/models/me.glb",
    image: "/img/me.jpg",
    depth: "/img/me-depth.png",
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
    },
  ],
  stack: [
    { name: "TypeScript", category: "Language", level: "Advanced" },
    { name: "React", category: "UI", level: "Advanced" },
    { name: "Next.js", category: "Framework", level: "Working knowledge" },
    { name: "Three.js", category: "Graphics", level: "Learning" },
  ],
  experience: [
    {
      company: "[Company or Team]",
      role: "[Role Title]",
      start: "[Start Date]",
      end: "Present",
      highlights: ["[Describe your contribution and its impact.]"],
    },
  ],
};
