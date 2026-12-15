"use client";

import { useEffect, useRef } from "react";
import { playSound } from "@/lib/audio";
import { fxConfig } from "@/lib/fxConfig";
import { gsap } from "@/lib/gsap";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./decrypt-lens.module.css";

const alphabet = "01<>/{}[]#+·";
const controls =
  "a, button, input, textarea, select, summary, [role=button], [contenteditable], [data-terminal-window]";
const poolSize = 40;

function useDecryptLens(layer: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!layer.current || !fxConfig.decryptLens) return;
    const node = layer.current;
    const reticle = node.firstElementChild as HTMLElement;
    const text = reticle.nextElementSibling as HTMLElement;
    const dots = Array.from(
      node.querySelectorAll<HTMLElement>("i"),
      (element) => ({ element, expires: 0 }),
    );
    const media = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    const root = document.documentElement;
    let tags: { tag: HTMLElement; rect: DOMRect }[] | undefined;
    let active: HTMLElement | undefined;
    let x = 0,
      y = 0,
      rx = 0,
      ry = 0;
    let lastMove = -Infinity,
      emitted = -Infinity,
      next = 0;
    let tracking = false,
      native = true,
      rich = false;
    let dirty = false;
    let selecting = false;

    function clearText() {
      if (!active) return;
      text.hidden = true;
      active = undefined;
    }
    function reset() {
      tracking = dirty = false;
      lastMove = -Infinity;
      node.removeAttribute("data-reticle");
      clearText();
      for (const dot of dots) {
        dot.expires = 0;
        dot.element.style.opacity = "0";
      }
    }
    function allowed() {
      const state = useSiteStore.getState();
      return (
        media.matches &&
        !document.hidden &&
        state.introState === "live" &&
        !state.noFlash &&
        !root.hasAttribute("data-destruct-eye")
      );
    }
    function refresh() {
      const scene = document.querySelector('.scene[data-gpu-tier="high"]');
      rich = Boolean(scene?.querySelector('canvas[data-ascii-quality="full"]'));
      quality.disconnect();
      if (scene)
        quality.observe(scene, {
          attributes: true,
          attributeFilter: ["data-ascii-quality"],
          childList: true,
          subtree: true,
        });
      tags = undefined;
      reset();
    }
    function track(event: PointerEvent) {
      if (
        event.pointerType !== "mouse" ||
        !allowed() ||
        document.querySelector("dialog[open], .screensaver")
      ) {
        if (tracking) reset();
        return;
      }
      x = event.clientX;
      y = event.clientY;
      selecting = event.buttons !== 0;
      native =
        selecting ||
        (event.target instanceof Element &&
          Boolean(event.target.closest(controls)));
      if (!tracking || native) {
        rx = x;
        ry = y;
      }
      tracking = dirty = true;
      lastMove = performance.now();
      node.toggleAttribute("data-reticle", !native);
      if (event.buttons) clearText();
    }
    function encounter() {
      // Measure only after pointer movement, and cache the targets until the route or tier changes.
      tags ??= Array.from(
        document.querySelectorAll<HTMLElement>("[data-decrypt]"),
        (tag) => ({
          tag,
          rect: tag.getBoundingClientRect(),
        }),
      );
      let closest: HTMLElement | undefined;
      let nearest = fxConfig.decryptLensTuning.radius ** 2;
      for (const { tag, rect } of tags) {
        if (!tag.isConnected) continue;
        if (
          !rect.width ||
          !rect.height ||
          rect.bottom < 0 ||
          rect.top > innerHeight
        )
          continue;
        const dx = Math.max(rect.left - x, 0, x - rect.right);
        const dy = Math.max(rect.top - y, 0, y - rect.bottom);
        const distance = dx * dx + dy * dy;
        if (distance <= nearest) {
          nearest = distance;
          closest = tag;
        }
      }
      if (closest === active) return;
      clearText();
      if (!closest) return;
      const label =
        closest.getAttribute("data-decrypt") ||
        closest.getAttribute("aria-label") ||
        closest.textContent?.trim();
      if (!label || label.length > 70) return;
      const face =
        closest.querySelector(".title-word")?.parentElement ?? closest;
      const rect = face.getBoundingClientRect();
      const font = getComputedStyle(face);
      text.style.font = font.font;
      text.style.letterSpacing = font.letterSpacing;
      text.style.transform = `translate3d(${rect.left}px,${rect.top}px,0)`;
      text.style.maxWidth = `${Math.min(rect.width, innerWidth - rect.left)}px`;
      text.textContent = label.replace(
        /[\p{L}\p{N}]/gu,
        () => alphabet[Math.floor(Math.random() * alphabet.length)],
      );
      text.hidden = false;
      active = closest;
      if (closest.matches("h1,h2,h3")) playSound("lens-tick");
    }
    function tick(_time: number, delta: number) {
      if (!tracking) return;
      if (!allowed()) {
        reset();
        return;
      }
      const now = performance.now();
      if (now - lastMove >= fxConfig.decryptLensTuning.resolveMs) clearText();
      else if (
        dirty &&
        rich &&
        !selecting &&
        window.getSelection()?.isCollapsed !== false
      )
        encounter();
      if (!native && (dirty || Math.abs(x - rx) + Math.abs(y - ry) > 0.25)) {
        const ease = 1 - Math.exp(-Math.min(delta, 50) * 0.021);
        rx += (x - rx) * ease;
        ry += (y - ry) * ease;
        reticle.style.transform = `translate3d(${rx}px,${ry}px,0) translate(-50%, -50%)`;
      }
      if (dirty && rich && !native && now - emitted > 28) {
        const dot = dots[next++ % dots.length];
        dot.element.style.transform = `translate3d(${rx}px,${ry}px,0)`;
        dot.expires = now + fxConfig.decryptLensTuning.trailMs;
        emitted = now;
      }
      dirty = false;
      for (const dot of dots) {
        if (!dot.expires) continue;
        const left = Math.max(0, dot.expires - now);
        dot.element.style.opacity = String(
          (left / fxConfig.decryptLensTuning.trailMs) * 0.55,
        );
        if (!left) dot.expires = 0;
      }
    }
    function onScroll() {
      tags = undefined;
      clearText();
    }
    const quality = new MutationObserver(refresh);
    const renderer = new MutationObserver((records) => {
      if (
        records.some(({ addedNodes }) =>
          Array.from(addedNodes).some(
            (element) =>
              element instanceof Element &&
              element.matches(".scene[data-gpu-tier], .screensaver"),
          ),
        )
      )
        refresh();
    });
    if (node.parentElement)
      renderer.observe(node.parentElement, { childList: true });
    const route = new MutationObserver(() => {
      tags = undefined;
      clearText();
    });
    const main = document.querySelector("main");
    if (main) route.observe(main, { childList: true });
    refresh();
    document.addEventListener("pointermove", track, { passive: true });
    document.addEventListener("pointerdown", reset);
    root.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("signal-motion-tier", refresh);
    document.addEventListener("visibilitychange", refresh);
    media.addEventListener("change", refresh);
    gsap.ticker.add(tick);
    return () => {
      quality.disconnect();
      renderer.disconnect();
      route.disconnect();
      reset();
      gsap.ticker.remove(tick);
      document.removeEventListener("pointermove", track);
      document.removeEventListener("pointerdown", reset);
      root.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("signal-motion-tier", refresh);
      document.removeEventListener("visibilitychange", refresh);
      media.removeEventListener("change", refresh);
    };
  }, [layer]);
}

export function DecryptLens() {
  const layer = useRef<HTMLDivElement>(null);
  useDecryptLens(layer);
  if (!fxConfig.decryptLens) return null;
  return (
    <div
      className={styles.layer}
      ref={layer}
      aria-hidden="true"
      data-decrypt-lens=""
    >
      <span className={styles.reticle} />
      <span className={styles.scramble} hidden />
      {Array.from({ length: poolSize }, (_, i) => (
        <i key={i}>{alphabet[i % alphabet.length]}</i>
      ))}
    </div>
  );
}
