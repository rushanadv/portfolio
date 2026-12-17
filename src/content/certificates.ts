// Add a certificate here and put its image in public/img/certs/ as a WebP
// around 1600 px wide. Use the corresponding /img/certs/ path below.
export interface Certificate {
  slug: string;
  title: string;
  host: string;
  team: string;
  image: string;
  note?: string;
  date?: string;
  kind?: "hackathon" | "course" | "award" | "other";
}

// Hackathon and program certificates, shown in the vault on the About section.
export const certificates: Certificate[] = [
  {
    slug: "shivalik",
    title: "National Level Hackathon",
    host: "Shivalik College of Engineering, Dehradun",
    team: "HeisenBugs",
    image: "/img/certs/shivalik.webp",
  },
  {
    slug: "ashoka",
    title: "Venture Varsity of Shatranj 3.0",
    host: "Ashoka University",
    team: "BASH",
    image: "/img/certs/ashoka.webp",
  },
  {
    slug: "bms",
    title: "MST Blockchain x Newrro 24-Hour Buildathon",
    host: "BMS College of Engineering",
    team: "HeisenBugs",
    image: "/img/certs/bms.webp",
  },
  {
    slug: "codehack",
    title: "CodeHack India, National Level Hackathon",
    host: "WeCodeCoders",
    team: "HeisenBugs",
    image: "/img/certs/codehack.webp",
  },
  {
    slug: "zero-dependency",
    title: "Zero Dependency 2026, 72-hour hackathon",
    host: "Hackathon Raptors",
    team: "404: Team Not Found",
    image: "/img/certs/zero-dependency.webp",
    note: "Shipped repo-vitals with the standard library alone.",
  },
  {
    slug: "dtu",
    title: "Vivekananda Innovation Hackathon 2026",
    host: "Delhi Technological University, New Delhi",
    team: "HeisenBugs",
    image: "/img/certs/dtu.webp",
  },
  {
    slug: "google",
    title: "Game On: Imagine the Impossible",
    host: "Google Student Ambassador Program 2026",
    team: "Solo",
    image: "/img/certs/google.webp",
    note: "Built an original game concept with Gemini and Nano Banana.",
  },
  {
    slug: "nsut",
    title: "REDLINE - ARES x Google Developer Groups NSUT, Shunya 2026",
    host: "Netaji Subhas University of Technology (NSUT), Delhi",
    team: "rushan.a26300",
    image: "/img/certs/nsut.webp",
  },
  {
    slug: "mits",
    title: "IEEE HackSynapse 2026 National Level 36-Hours Hackathon",
    host: "Madhav Institute of Technology and Science",
    team: "Solo",
    image: "/img/certs/mits.webp",
  },
];
