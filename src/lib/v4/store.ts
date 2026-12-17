"use client";

import { create } from "zustand";

export const v4Sections = [
  "me",
  "projects",
  "certificates",
  "robotics",
  "opensource",
  "track-record",
  "contact",
] as const;
export type V4Section = (typeof v4Sections)[number];

export const sectionLabels: Record<V4Section, string> = {
  me: "Me",
  projects: "Projects",
  certificates: "Certificates",
  robotics: "Robotics",
  opensource: "Open source",
  "track-record": "Track record",
  contact: "Contact",
};

export const chapterRoutes: Record<V4Section, string> = {
  me: "/",
  projects: "/projects",
  certificates: "/certificates",
  robotics: "/robotics",
  opensource: "/open-source",
  "track-record": "/track-record",
  contact: "/contact",
};

/** IDs shared by the route choreography and the dots transition shader. */
export const sectionTransitionIds: Record<V4Section, number> = {
  me: 1,
  projects: 2,
  certificates: 3,
  robotics: 4,
  opensource: 5,
  "track-record": 6,
  contact: 7,
};

export const sectionFormations: Record<V4Section, string> = {
  me: "portrait",
  projects: "field",
  certificates: "certificates",
  robotics: "robotics",
  opensource: "opensource",
  "track-record": "hackathons",
  contact: "hello",
};

export function sectionForPath(pathname: string): V4Section {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return "me";
  if (
    clean === "/projects" ||
    clean.startsWith("/projects/") ||
    clean === "/work" ||
    clean.startsWith("/work/")
  ) {
    return "projects";
  }
  if (clean === "/certificates") return "certificates";
  if (clean === "/robotics") return "robotics";
  if (clean === "/open-source") return "opensource";
  if (clean === "/track-record") return "track-record";
  if (clean === "/contact") return "contact";
  return "me";
}

type Intro = "loading" | "choice" | "live";

interface V4State {
  intro: Intro;
  section: V4Section;
  sound: boolean;
  /** Active page default formation requested via useFormation(). */
  routeFormation: string | null;
  /** Loading tasks the preloader waits for: name → done. */
  tasks: Record<string, boolean>;
  setIntro: (intro: Intro) => void;
  setSection: (section: V4Section) => void;
  setSound: (sound: boolean) => void;
  setRouteFormation: (formation: string | null) => void;
  addTask: (name: string) => void;
  finishTask: (name: string) => void;
}

export const useV4 = create<V4State>((set) => ({
  intro: "loading",
  section: "me",
  sound: false,
  routeFormation: null,
  tasks: {},
  setIntro: (intro) => set({ intro }),
  setSection: (section) => set({ section }),
  setSound: (sound) => set({ sound }),
  setRouteFormation: (routeFormation) => set({ routeFormation }),
  addTask: (name) =>
    set((state) =>
      name in state.tasks
        ? state
        : { tasks: { ...state.tasks, [name]: false } },
    ),
  finishTask: (name) =>
    set((state) => ({ tasks: { ...state.tasks, [name]: true } })),
}));

/** Shared, mutable per-frame signals (read in render loops, never in React). */
export const v4Signal = {
  /** 0..1 progress through the whole page. */
  progress: 0,
  /** Smoothed scroll velocity in px/frame. */
  velocity: 0,
  /** Pointer in normalised device coords (-1..1). */
  pointer: { x: 0, y: 0, active: false },
  /** Index of the featured work card nearest the middle of the screen. */
  workCard: 0,
  /** Spotlight stage state synced per-frame without React re-renders. */
  spotlight: {
    active: false,
    tone: 0,
    cx: 0,
    cy: 0,
    radiusWorld: 0,
    lens: 0,
    formationId: "project-image:docsdrive",
  },
  /** Gesture progress survives router navigation independently of clicked transitions. */
  pull: { id: 0, progress: 0 },
  introPortrait: false,
  /** Clicked transition state. */
  transition: {
    id: 0,
    progress: 0,
    variant: 0,
    simple: 0,
    anchorX: 0,
    anchorY: 0,
  },
  /** Curved projects strip showcase state (updated per-frame without React re-renders). */
  strip: {
    active: false,
    scrollOffset: 0,
    targetOffset: 0,
    stride: 8.6,
    velocity: 0,
    hoverIndex: -1,
    focusIndex: -1,
    activeIndex: 0,
    expanding: false,
    expandIndex: -1,
    expandProgress: 0,
    lastSlug: null as string | null,
    enterAt: null as "first" | "last" | null,
    reducedMotion: false,
    useDomFallback: false,
  },
};
