import { site } from "./site";
import type { SignalSection, SignalShapePoint } from "@/lib/signalObjectState";

// EDIT ME: hotspot copy
type Hotspot = {
  id: string;
  label: string;
  title: string;
  body: string;
  shapePoint: SignalShapePoint;
};

function project(slug: string) {
  return site.projects.find((entry) => entry.slug === slug);
}

const docs = project("docsdrive");
const vaani = project("vaani");
const nyay = project("nyaylink");
const sword = project("sword-history");

export const hotspots: Record<SignalSection, readonly Hotspot[]> = {
  about: [
    {
      id: "profile",
      label: "origin // decode",
      title: site.name,
      body: `I'm a ${site.role.toLowerCase().replace(" / ", " and ")}. ${site.tagline}`,
      shapePoint: { u: 0.19, v: 0.66 },
    },
    {
      id: "building",
      label: "current // decode",
      title: nyay?.title ?? "Currently building",
      body: `I'm building ${site.currentlyBuilding}. ${nyay?.summary ?? ""}`,
      shapePoint: { u: 0.34, v: 0.37 },
    },
  ],
  work: [
    {
      id: "docsdrive",
      label: "docs // decode",
      title: docs?.title ?? "DocsDrive",
      body: docs?.summary ?? "",
      shapePoint: { u: 0.31, v: 0.62 },
    },
    {
      id: "vaani",
      label: "sign // decode",
      title: vaani?.title ?? "Vaani",
      body: vaani?.summary ?? "",
      shapePoint: { u: 0.56, v: 0.43 },
    },
    {
      id: "sword",
      label: "blades // decode",
      title: sword?.title ?? "Sword History",
      body: sword?.summary ?? "",
      shapePoint: { u: 0.76, v: 0.67 },
    },
  ],
  experience: [
    {
      id: "frontend",
      label: "frontend // decode",
      title: "React and Next.js",
      body: "React and Next.js are in my frontend stack. DocsDrive and NyayLink use Next.js.",
      shapePoint: { u: 0.37, v: 0.14 },
    },
    {
      id: "graphics",
      label: "graphics // decode",
      title: "Three.js and GLSL",
      body: "I'm learning Three.js and GLSL. Sword History uses Three.js.",
      shapePoint: { u: 0.79, v: 0.9 },
    },
  ],
  contact: [
    {
      id: "email",
      label: "email // decode",
      title: "Email",
      body: `You can reach me at ${site.email}.`,
      shapePoint: { u: 0.6, v: 0.58 },
    },
    {
      id: "github",
      label: "github // decode",
      title: "GitHub",
      body: `My GitHub profile is ${site.socials.github.replace("https://", "")}.`,
      shapePoint: { u: 0.1, v: 0.66 },
    },
  ],
};
