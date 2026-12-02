"use client";

import { useEffect, useRef } from "react";
import { heroFaceMotion } from "@/lib/heroFaceMotion";
import { site } from "@/content/site";
import { finishBootAsset } from "@/lib/bootPreload";
import { observeRenderVisibility } from "@/lib/renderVisibility";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { avatarLuminance } from "./Avatar";

const glyphs = " .:;+=xX#@";

export default function Canvas2D() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext("2d", { alpha: false });
    if (!surface || !ctx) {
      finishBootAsset("scene", "fallback");
      return;
    }
    const grid = document.createElement("canvas");
    grid.width = 60;
    grid.height = 52;
    const sampler = grid.getContext("2d", { willReadFrequently: true });
    let photo: ImageData | undefined;
    const img = new Image();
    let timer = 0;
    let running = true;
    let tiltX = 0;
    let tiltY = 0;
    let ripple: { x: number; y: number; at: number } | null = null;
    let marked = false;
    let aimX = 0,
      aimY = 0,
      followX = 0,
      followY = 0,
      breathTime = 0;
    let lastFrame = 0;
    const hero = document.getElementById("hero");

    const tick = () => {
      if (!running) return;
      const { clientWidth: width, clientHeight: height } = surface;
      if (!width || !height) return;
      if (surface.width !== width || surface.height !== height) {
        surface.width = width;
        surface.height = height;
      }
      const state = useSiteStore.getState();
      const safe = state.noFlash;
      const time = performance.now() / 1000;
      const phase = safe ? 0 : Math.floor(time * 2);
      const accent = themes[state.theme];
      const step = width < 650 ? 9 : 13;
      const frameDelta = Math.min(0.05, Math.max(0, time - lastFrame));
      lastFrame = time;
      const live =
        !safe && state.introState === "live" && state.activeSection === "hero";
      const config = heroFaceMotion;
      if (live) breathTime += frameDelta;
      const damping = 1 - Math.exp(-config.damping * frameDelta);
      followX += (aimX - followX) * damping;
      followY += (aimY - followY) * damping;
      const breath = live ? Math.sin(breathTime * config.breathSpeed) : 0;
      const size =
        Math.min(width * 0.82, height * 0.7, 510) *
        (1 + breath * config.breathScale);
      const cx = width * (width < 650 ? 0.5 : 0.72) + tiltX;
      const cy = height * (state.introState === "live" ? 0.34 : 0.49) + tiltY;
      const visible =
        state.introState !== "live" || state.activeSection === "hero";
      const edit =
        safe || state.introState !== "live" || !hero
          ? 0
          : Math.max(
              0,
              Math.min(
                1,
                -hero.getBoundingClientRect().top /
                  Math.max(1, hero.offsetHeight),
              ),
            );
      const selection = Math.min(1, Math.max(0, (edit - 0.1) / 0.25));
      const fade = 1 - Math.min(1, Math.max(0, (edit - 0.35) / 0.42));
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#050607";
      ctx.fillRect(0, 0, width, height);
      ctx.font = `600 ${step}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = accent.phosphor;
      for (let y = step; y < height; y += step * 1.35) {
        for (let x = step; x < width; x += step) {
          const u = (x - cx) / size + 0.5;
          const v = (y - cy) / size + 0.5;
          let light = 0;
          if (visible && u >= 0 && u < 1 && v >= 0 && v < 1) {
            if (photo) {
              const at =
                (Math.floor(v * grid.height) * grid.width +
                  Math.floor(u * grid.width)) *
                4;
              const luma =
                (photo.data[at] * 0.21 +
                  photo.data[at + 1] * 0.72 +
                  photo.data[at + 2] * 0.07) /
                255;
              light =
                Math.max(0, luma - 0.14) *
                Math.max(0, 1 - ((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2.8);
            } else light = avatarLuminance(u * 2 - 1, v * 2 - 1);
          }
          const age = ripple ? time - ripple.at : 2;
          const ring =
            ripple && age < 0.75
              ? Math.max(
                  0,
                  1 -
                    Math.abs(
                      Math.hypot(x - ripple.x, y - ripple.y) - age * 260,
                    ) /
                      14,
                ) *
                (1 - age / 0.75)
              : 0;
          const noise = (x * 17 + Math.floor(y * 83) + phase * 7) % 13;
          ctx.globalAlpha = Math.min(
            0.82,
            0.025 + noise * 0.003 + light * 0.84 + ring * 0.55,
          );
          const index =
            light > 0.08
              ? Math.max(1, Math.min(9, Math.round(light * 11)))
              : 1 + (noise % 8);
          if (visible && light > 0.12 && selection > 0 && v < selection) {
            ctx.globalAlpha = fade * 0.86;
            ctx.fillStyle = accent.phosphor;
            ctx.fillRect(x - step * 0.5, y - step * 0.63, step, step * 1.28);
            ctx.fillStyle = "#050607";
          } else if (light > 0.12) {
            ctx.globalAlpha *= fade;
          }
          const depth =
            live && light > 0.08 && selection === 0
              ? Math.min(1, light * 1.7)
              : 0;
          const drift = depth * step * config.parallaxCells;
          ctx.fillText(glyphs[index], x + followX * drift, y + followY * drift);
          ctx.fillStyle = accent.phosphor;
        }
      }
      if (!marked) {
        marked = true;
        finishBootAsset("scene", "ready");
      }
    };

    const onPoint = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        aimX = Math.max(-1, Math.min(1, (event.clientX / innerWidth) * 2 - 1));
        aimY = Math.max(-1, Math.min(1, (event.clientY / innerHeight) * 2 - 1));
      }
    };
    const onTilt = (event: DeviceOrientationEvent) => {
      if (useSiteStore.getState().noFlash) return;
      tiltX = Math.max(-19, Math.min(19, (event.gamma ?? 0) * 0.6));
      aimX = tiltX / 19;
      tiltY = Math.max(-14, Math.min(14, ((event.beta ?? 48) - 48) * 0.4));
      aimY = tiltY / 14;
    };
    const onTap = (event: PointerEvent) => {
      if (useSiteStore.getState().noFlash || event.pointerType !== "touch")
        return;
      ripple = {
        x: event.clientX,
        y: event.clientY,
        at: performance.now() / 1000,
      };
      const orientation =
        window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<string>;
        };
      if (orientation?.requestPermission && !permissionRequested) {
        permissionRequested = true;
        void orientation.requestPermission().catch(() => {});
      }
    };
    let permissionRequested = false;
    img.onload = () => {
      if (!sampler) return;
      sampler.drawImage(img, 0, 0, grid.width, grid.height);
      try {
        photo = sampler.getImageData(0, 0, grid.width, grid.height);
      } catch {
        /* The procedural portrait covers unavailable pixels. */
      }
      tick();
    };
    img.src = site.avatar.image;
    const stop = observeRenderVisibility(surface, (visible) => {
      running = visible;
      clearInterval(timer);
      if (visible) {
        tick();
        timer = window.setInterval(tick, 84);
      }
    });
    window.addEventListener("pointerup", onTap, { passive: true });
    window.addEventListener("pointermove", onPoint, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      stop();
      clearInterval(timer);
      img.onload = null;
      window.removeEventListener("pointerup", onTap);
      window.removeEventListener("pointermove", onPoint);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className="scene scene-2d"
      aria-hidden="true"
      data-gpu-tier="2d"
    />
  );
}
