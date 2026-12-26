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
  /** More pictures for the project page. */
  shots?: { src: string; alt: string; height?: number }[];
  download?: {
    files: { label: string; href: string }[];
    note: string;
    command: string;
  };
  /** Shown in link previews instead of the cover. */
  socialImage?: string;
  /** Who else must be named under the pictures. */
  credit?: { text: string; href: string };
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
    slug: "axlr8",
    title: "axlr8",
    year: 2026,
    origin: {
      kind: "Personal build",
      label: "Free to play, nothing to install",
    },
    role: "Developer",
    summary:
      "A racing game on real roads in Singapore and Japan that runs in a browser tab.",
    stack: ["TypeScript", "Three.js", "WebGL2", "GLSL", "Web Audio", "Vite"],
    links: {
      live: "https://www.axlr8.top",
      source: "https://github.com/rushanadv/axlr8",
    },
    coverImage: "/img/projects/axlr8-hakone.webp",
    coverAlt:
      "A red sports car leaving a lit mountain tunnel on the Hakone track in axlr8.",
    socialImage: "/img/projects/axlr8-social.jpg",
    shots: [
      {
        src: "/img/projects/axlr8-marina-bay.webp",
        alt: "The red Meridian GT on the wide road at Marina Bay in axlr8, with the skyline behind it.",
        height: 900,
      },
      {
        src: "/img/projects/axlr8-orchard.webp",
        alt: "The black Wedge 88 on Orchard Road in axlr8, between trees and glass buildings.",
        height: 900,
      },
      {
        src: "/img/projects/axlr8-above-hakone.webp",
        alt: "The Hakone track in axlr8 from straight above: tight bends through a forest in autumn colours.",
        height: 900,
      },
    ],
    credit: {
      text: "Map data © OpenStreetMap contributors",
      href: "https://www.openstreetmap.org/copyright",
    },
    caseStudy: {
      problem:
        "A racing game often starts with a long download and a made-up track. This one opens from a link, on streets you can find on a map.",
      process:
        "Three tracks start as OpenStreetMap data: Marina Bay, Orchard Road and the mountain road at Hakone. Scripts join the roads into a lap and raise the buildings from their outlines. The cities, the two cars and the engine sounds are all made in code, with no downloaded 3D models or recordings. The car is simulated 120 times a second, with its own load, spin and grip for every tyre.",
      result:
        "Live, and free to play without an account. On my own Mac it reaches the start line in about 3.6 seconds and keeps up 60 frames a second. The maps are not exact copies: I widened roads and closed side streets to make them good to race on. It still needs a test on a real phone.",
    },
  },
  {
    slug: "sill",
    title: "Sill",
    year: 2026,
    origin: {
      kind: "Personal build",
      label: "The sky over anywhere, live",
    },
    role: "Developer",
    summary:
      "Pick any city. The window mists over, writes its name, then clears onto its sky as it is right now.",
    stack: ["Next.js", "React", "TypeScript", "Three.js", "GSAP", "Web Audio"],
    links: {
      live: "https://window-sill.vercel.app/",
      source: "https://github.com/rushanadv/sill",
    },
    coverImage: "/img/projects/sill-window.webp",
    coverAlt:
      "Sill’s window over Alta, Norway: the name written in the mist on the glass, with green northern lights behind a cat and a lit candle.",
    shots: [
      {
        src: "/img/projects/sill-northern-lights.webp",
        alt: "Sill’s garden over Höfn, Iceland: northern lights above a small cabin, a campfire and a string of lights.",
      },
      {
        src: "/img/projects/sill-above.webp",
        alt: "Sill looking up from Kolkata: 957 satellites overhead, drawn as dots around the Earth.",
      },
      {
        src: "/img/projects/sill-rain.webp",
        alt: "Sill’s weather globe: a band of rain crossing the eastern United States, over Asheville.",
      },
    ],
    caseStudy: {
      problem:
        "Weather apps give you the sky as numbers. I wanted to sit under it, and to see what someone far away is seeing at this moment.",
      process:
        "The page is a window. Your city is written in the mist on the glass, and you can wipe it clear. Pick another city and the room stays while the world outside changes. The scenes are drawn, but the clouds, rain, stars, moon and northern lights follow live public data. You can move to the garden, look up at every catalogued satellite overhead, or share the sky with up to seven friends.",
      result:
        "Live and free to use, with no account. It runs at 60 frames a second on my own computer. I have not tested it on real phones yet.",
    },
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
    shots: [
      {
        src: "/img/projects/sword-history-preview.webp",
        alt: "Sword History blade rack",
      },
    ],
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
    shots: [
      {
        src: "/img/projects/docsdrive-preview.webp",
        alt: "DocsDrive 3D workstation",
      },
    ],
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
    shots: [
      { src: "/img/projects/vaani-preview.webp", alt: "Vaani learn page" },
    ],
    credit: {
      text: "The hand is based on Rigged hand by Elena FF, CC BY-SA 4.0",
      href: "https://sketchfab.com/3d-models/rigged-hand-eae97cc2a742413cb5338ab942b12c1e",
    },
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
      "Turns your syllabus into a map of topics, then tells you what to study today and why.",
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
    coverImage: "/img/projects/gurukul-ai-home.webp",
    coverAlt: "GuruKul AI home page with the headline “Knowledge has gravity.”",
    shots: [
      {
        src: "/img/projects/gurukul-ai-map.webp",
        alt: "GuruKul AI’s study screen: a map of 36 maths topics joined by lines, beside a list for today.",
      },
      {
        src: "/img/projects/gurukul-ai-topic.webp",
        alt: "The Derivatives topic opened in GuruKul AI, showing what comes before it and what it leads to.",
      },
    ],
    caseStudy: {
      problem:
        "A syllabus is a flat list. It does not say which topic holds up the others, or what to open first tonight.",
      process:
        "Upload a PDF, a Word file or plain text and it becomes a map, with each topic linked to the ones it needs. A daily list gives a reason for every pick. You study with a timer, a short check lights the topic up, and it comes back for review before you forget it. AI can help read the syllabus, but the map and the plan work without it.",
      result:
        "It began in a 24-hour round and has since been rebuilt into a full study tool. The pictures here show the new version. The live link still opens the hackathon build, and no class has tried it yet.",
    },
  },
  {
    slug: "fasalniti",
    title: "FasalNiti",
    year: 2026,
    origin: {
      kind: "Hackathon prototype",
      label: "Seva First 2026",
      detail: "DTU, team Kisaan",
    },
    role: "Developer & Presentation Lead",
    summary:
      "Tells a farmer where to sell a crop, and how much money comes home after every cost.",
    stack: ["Preact", "TypeScript", "Vite", "Node.js", "Postgres"],
    links: { live: "https://fasalniti-ftw.vercel.app/", source: "" },
    coverImage: "/img/projects/fasalniti.webp",
    coverAlt:
      "FasalNiti’s answer for 20 quintals of potato: Sonipat mandi, about ₹21,475 to take home, with all costs compared.",
    shots: [
      {
        src: "/img/projects/fasalniti-prices.webp",
        alt: "FasalNiti’s first screen asking “What are you selling today?” above a table of mandi prices.",
      },
    ],
    caseStudy: {
      problem:
        "The market with the highest price is often not the one that pays the most. Transport, loading, commission and spoilage are taken out later, after the crop has already travelled.",
      process:
        "Choose a crop, an amount and a village. FasalNiti takes government mandi prices, removes each cost and compares what is left. Any cost that is only a guess is marked as one and can be corrected. It opens in Hindi, is made for low-cost Android phones and can read the answer aloud.",
      result:
        "Rebuilt from scratch after the hackathon, starting with Sonipat in Haryana. These pictures come from the full version with real mandi prices. The live link shows the screens only, because its price server is not online yet.",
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
      source: "https://github.com/Vlyxir/envidff",
    },
    download: {
      files: [
        {
          label: "Download for Mac",
          href: "https://github.com/Vlyxir/envidff/raw/main/repo-vitals",
        },
        {
          label: "Download for Windows",
          href: "https://github.com/Vlyxir/envidff/raw/main/repo-vitals.exe",
        },
      ],
      note: "The Mac file is for Apple chips. The easiest way to get and start it is to paste these three lines into Terminal. On Linux, build it from the source with make.",
      command:
        "curl -LO https://github.com/Vlyxir/envidff/raw/main/repo-vitals\nchmod +x repo-vitals\n./repo-vitals",
    },
    coverImage: "/img/projects/repo-vitals-menu.webp",
    coverAlt: "The repo-vitals menu in a terminal, listing its six tools.",
    shots: [
      {
        src: "/img/projects/repo-vitals-envdiff.webp",
        alt: "envdiff comparing two settings files and finding one missing value and one placeholder.",
        height: 875,
      },
      {
        src: "/img/projects/repo-vitals-leakdog.webp",
        alt: "leakdog finding an example AWS key left in a sample project.",
        height: 624,
      },
      {
        src: "/img/projects/repo-vitals-codeaudit.webp",
        alt: "codeaudit counting the files, lines and to-do notes in the repo-vitals code.",
        height: 981,
      },
    ],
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
  tagline: "Scroll down. Nothing here stays solid.",
  statement:
    "I am Rushan Advani, a student developer four months into building in public. I write Java and Python, I am learning Spring Boot on my own, and I ship. Most of it started at a hackathon.",
  now: { label: "NyayLink", slug: "nyaylink" },
  openTo: "internships and freelance work",
  email: "rushan.a26300@nst.rishihood.edu.in",
  github: "https://github.com/rushanadv",
  linkedin: "https://www.linkedin.com/in/rushan-advani-98b815409/",
  portrait: "/img/me.webp",
  portraitCut: "/img/me-cut.webp",
  portraitDepth: "/img/me-depth.webp",
  helmet: "/img/helmet.webp",
  projects,
};

/** The three kinds of work, in the order the projects are in. */
export const groups = [
  { title: "Startup", kind: "Startup" },
  { title: "Personal projects", kind: "Personal build" },
  { title: "Hackathon projects", kind: "Hackathon prototype" },
].map((group) => ({
  ...group,
  projects: projects.filter(({ origin }) => origin.kind === group.kind),
}));
