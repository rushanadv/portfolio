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

type Intro = "loading" | "choice" | "live";

interface V4State {
  intro: Intro;
  section: V4Section;
  sound: boolean;
  /** Loading tasks the preloader waits for: name → done. */
  tasks: Record<string, boolean>;
  setIntro: (intro: Intro) => void;
  setSection: (section: V4Section) => void;
  setSound: (sound: boolean) => void;
  addTask: (name: string) => void;
  finishTask: (name: string) => void;
}

export const useV4 = create<V4State>((set) => ({
  intro: "loading",
  section: "me",
  sound: false,
  tasks: {},
  setIntro: (intro) => set({ intro }),
  setSection: (section) => set({ section }),
  setSound: (sound) => set({ sound }),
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
  guide: { x: 0, y: 0 },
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
  /** Scrubbed chapter transition state (driven synchronously by ChapterTransition). */
  transition: {
    id: 0,
    progress: 0,
    variant: 0,
    simple: 0,
    anchorX: 0,
    anchorY: 0,
  },
};
