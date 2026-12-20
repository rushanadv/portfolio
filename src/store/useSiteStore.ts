"use client";

import { create } from "zustand";
import { themes, type Theme } from "@/lib/themes";

export const sectionIds = [
  "hero",
  "about",
  "work",
  "signal-log",
  "open-source",
  "robotics",
  "stack",
  "experience",
  "contact",
] as const;
export type Section = (typeof sectionIds)[number];

interface SiteState {
  theme: Theme;
  soundOn: boolean;
  noFlash: boolean;
  setNoFlash: (enabled: boolean) => void;
  introState: "boot" | "gate" | "live";
  activeSection: Section;
  terrainAvailable: boolean;
  terrainActive: boolean;
  setTerrainAvailable: (available: boolean) => void;
  setTerrainActive: (active: boolean) => void;
  setTheme: (theme: Theme) => void;
  setSound: (soundOn: boolean) => void;
  setIntro: (intro: SiteState["introState"]) => void;
  setSection: (section: Section) => void;
}

export const useSiteStore = create<SiteState>((set) => ({
  theme: "ice",
  soundOn: false,
  noFlash: false,
  setNoFlash: (enabled) => {
    document.documentElement.toggleAttribute("data-no-flash", enabled);
    try {
      localStorage.setItem("signal-no-flash", enabled ? "1" : "0");
    } catch {}
    set({ noFlash: enabled });
  },
  introState: "boot",
  activeSection: "hero",
  terrainAvailable: false,
  terrainActive: false,
  setTerrainAvailable: (terrainAvailable) => set({ terrainAvailable }),
  setTerrainActive: (terrainActive) => set({ terrainActive }),
  setTheme: (theme) => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.setProperty("--phosphor", themes[theme].phosphor);
    root.style.setProperty("--phosphor-glow", themes[theme].glow);
    try {
      localStorage.setItem("signal-theme", theme);
    } catch {
      // Storage can be disabled in private contexts.
    }
    set({ theme });
  },
  setSound: (soundOn) => set({ soundOn }),
  setIntro: (introState) => set({ introState }),
  setSection: (activeSection) => set({ activeSection }),
}));
