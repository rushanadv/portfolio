export type ProjectKind = "Startup" | "Hackathon prototype" | "Personal build";

export interface ProjectOrigin {
  kind: ProjectKind;
  label: string;
  detail?: string;
}

export interface Project {
  slug: string;
  title: string;
  year: number;
  role: string;
  origin: ProjectOrigin;
  summary: string;
  stack: string[];
  links: { live: string; source: string };
  coverImage: string;
  coverAlt: string;
  previewImage?: string;
  previewAlt?: string;
  caseStudy?: { problem: string; process: string; result: string };
}

const projects: Project[] = [
  {
    slug: "nyaylink",
    title: "NyayLink",
    origin: {
      kind: "Startup",
      label: "Founder-built and live",
    },
    year: 2026,
    role: "Developer",
    summary:
      "India’s legal access platform for plain-language guidance, multilingual intake and an advocate directory with upfront fees. Booking is currently a demo.",
    stack: ["Next.js"],
    links: { live: "https://www.nyay.link/", source: "" },
    coverImage: "/img/projects/nyaylink-preview.webp",
    coverAlt: "NyayLink home page with the headline “Justice Made Accessible.”",
  },
  {
    slug: "docsdrive",
    title: "DocsDrive",
    origin: {
      kind: "Hackathon prototype",
      label: "Hacktoberfest",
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
  },
  {
    slug: "vaani",
    title: "Vaani",
    origin: {
      kind: "Hackathon prototype",
      label: "Caffeine & Code",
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
  },
  {
    slug: "sword-history",
    title: "Sword History",
    origin: {
      kind: "Personal build",
      label: "Built for the love of it",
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
  },
  {
    slug: "gurukul-ai",
    title: "GuruKul AI",
    year: 2026,
    origin: {
      kind: "Hackathon prototype",
      label: "Prayas Tech",
      detail: "Plaksha University, team HeisenBugs",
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
    coverAlt: "GuruKul AI home page with the headline “Knowledge has gravity.”",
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
    title: "FasalSathi × FasalNiti",
    year: 2026,
    origin: {
      kind: "Hackathon prototype",
      label: "Seva First 2026",
      detail: "DTU, team Kisaan",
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
    title: "LifeRPG",
    year: 2026,
    origin: {
      kind: "Hackathon prototype",
      label: "Tech Zephyr 4.0",
      detail: "IIT Bhubaneswar, 24 hours",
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
    title: "repo-vitals",
    year: 2026,
    origin: {
      kind: "Hackathon prototype",
      label: "Zero Dependency",
      detail: "72 hours, no third-party packages",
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
    coverAlt: "Title card for repo-vitals listing its six command-line tools.",
    caseStudy: {
      problem:
        "Checking a repo's health usually means downloading half the internet first.",
      process:
        "cfgcheck, codeaudit, dupfinder, envdiff, envlint and leakdog in a single multi-call binary. Duplicates are found by size, then a 4 KB hash, then full SHA-256, with SHA-256 written by hand. Runs as an interactive menu or in CI on macOS, Linux and Windows.",
      result:
        "Shipped inside a hackathon where the dependency manifest had to be empty.",
    },
  },
];

export const site = {
  name: "Rushan Advani",
  role: "Student developer",
  /** How people also type the name into a search box. */
  otherNames: ["Rushan", "RushanAdvani", "rushanadvani", "rushanadv"],
  /** What search engines and link previews show. */
  description:
    "Rushan Advani is a student developer who writes Java and Python, builds at hackathons and makes combat robots. See the projects and drive the robot.",
  headline: "I build things that feel alive.",
  tagline: "Everything here is made of text, because I write it.",
  statement:
    "I am Rushan Advani, a student developer four months into building in public. I write Java and Python, I am learning Spring Boot on my own, and I ship. Most of it started at a hackathon.",
  now: { label: "NyayLink", slug: "nyaylink" },
  openTo: "internships and freelance work",
  email: "rushan.a26300@nst.rishihood.edu.in",
  github: "https://github.com/rushanadv",
  linkedin: "https://www.linkedin.com/in/rushan-advani-98b815409/",
  portrait: "/img/me.webp",
  portraitDepth: "/img/me-depth.webp",
  projects,
};
