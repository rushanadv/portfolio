"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { loaded, loadProgress, reveal } from "@/lib/loading";

const glyphs = "RSHNDVI0123456789{}()<>[]/=+*&#%$";
const [first, last] = site.name.toUpperCase().split(" ");
const count = first.length + last.length;

const word = (text: string) => (
  <span className="clip">
    <span>
      {[...text].map((letter, i) => (
        <i key={i}>
          <b>{letter}</b>
          <em />
        </i>
      ))}
    </span>
  </span>
);

/**
 * The name is typeset letter by letter as things really load, in the exact place
 * it has on the page. When the paper lifts, the ink turns to light.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const element = root.current;
    if (!element || !html.classList.contains("loading")) {
      setGone(true);
      return;
    }
    element.dataset.live = "";
    loaded("app");
    void document.fonts.ready.then(() => loaded("fonts"));

    const letters = [...element.querySelectorAll("i")];
    const started = performance.now();
    let shown = 0;
    let set = -1;
    let tween: gsap.core.Tween | undefined;

    const tick = (_: number, delta: number) => {
      const time = (performance.now() - started) / 1000;
      // Never faster than the eye can read, never longer than the visitor will wait.
      const goal = time > 2.4 ? 1 : Math.min(loadProgress(), time / 1.3);
      shown = Math.min(goal, shown + Math.max(0.004, (goal - shown) * 0.14));
      number.current!.textContent = String(Math.round(shown * 100));
      element.style.setProperty("--p", shown.toFixed(4));

      const ready = Math.floor(shown * count + 0.001);
      if (ready !== set) {
        set = ready;
        letters.forEach((letter, i) =>
          letter.toggleAttribute("data-set", i < ready),
        );
      }
      if (Math.floor(time * 18) !== Math.floor((time - delta / 1000) * 18))
        for (let i = ready; i < count; i++)
          letters[i].lastElementChild!.textContent =
            glyphs[Math.floor(Math.random() * glyphs.length)];

      if (shown < 1) return;
      gsap.ticker.remove(tick);
      tween = gsap.to(element, {
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 1.15,
        delay: 0.18,
        ease: "expo.inOut",
        onStart: reveal,
        onComplete: () => setGone(true),
      });
    };
    gsap.set(element, { clipPath: "inset(0% 0% 0% 0%)" });
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      tween?.kill();
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={root} className="loader" aria-hidden="true">
      <div className="loader-top">
        <p className="hero-line">Setting the type</p>
        <p className="loader-count">
          <span ref={number}>0</span>
        </p>
      </div>
      <p className="hero-name">
        {word(first)} {word(last)}
      </p>
      <div className="loader-foot">
        <span />
      </div>
    </div>
  );
}
