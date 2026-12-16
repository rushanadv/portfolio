"use client";

import { useEffect, useLayoutEffect } from "react";
import { registerScrollTrigger } from "@/lib/gsap";
import { startSmoothScroll } from "@/lib/lenis";
import { bindAnchorLinks, observeReveals } from "@/lib/v4/page";
import {
  bindSoundVisibility,
  setSoundEnabled,
  storedSound,
} from "@/lib/v4/sound";
import { useV4 } from "@/lib/v4/store";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Runtime for v4 pages other than home: no preloader, straight to live. */
export function V4Page() {
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-v4-js", "");
    root.setAttribute("data-v4-live", "");
    return () => {
      root.removeAttribute("data-v4-js");
      root.removeAttribute("data-v4-live");
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    registerScrollTrigger();
    const stopScroll = startSmoothScroll();
    const stopReveals = observeReveals();
    const unbindAnchors = bindAnchorLinks();
    // A direct visit keeps the sound choice made on an earlier visit, and the
    // visitor has now entered: going home later skips the preloader.
    const store = useV4.getState();
    if (store.intro !== "live") {
      if (storedSound()) {
        setSoundEnabled(true);
        store.setSound(true);
      }
      store.setIntro("live");
    }
    const unbindSound = bindSoundVisibility();
    return () => {
      stopScroll();
      stopReveals();
      unbindAnchors();
      unbindSound();
    };
  }, []);
  return null;
}
