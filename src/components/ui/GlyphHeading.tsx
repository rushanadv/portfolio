"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createGlyphField, samplePixels } from "@/lib/glyphField";
import { registerIdleHeading } from "@/lib/signalIdle";
import { registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import styles from "./glyphHeading.module.css";

const motionQuery = "(prefers-reduced-motion: no-preference)";

function subscribeMotion(callback: () => void) {
  const query = matchMedia(motionQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function GlyphHeading({
  text,
  as: Heading = "h2",
  id,
  className,
}: {
  text: string;
  as?: "h1" | "h2";
  id?: string;
  className?: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const played = useRef(false);
  const motion = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia(motionQuery).matches,
    () => false,
  );

  useEffect(() => {
    const node = heading.current;
    const label = copy.current;
    const surface = canvas.current;
    if (!motion || !node || !label || !surface) return;

    let field: ReturnType<typeof createGlyphField> | undefined;
    let unregisterIdle: (() => void) | undefined;
    let trigger: ScrollTrigger | undefined;
    let disposed = false;
    const activate = () => {
      if (field || disposed || !surface.getContext("2d")) return;

      const range = document.createRange();
      field = createGlyphField({
        canvas: surface,
        sampleShape: (context, width, height, cell) => {
          const style = getComputedStyle(node);
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          if ("letterSpacing" in context)
            context.letterSpacing = style.letterSpacing;
          context.fillStyle = "#fff";

          const textNode = label.firstChild;
          if (!textNode) return [];
          const bounds = surface.getBoundingClientRect();
          const ascent = context.measureText(text).fontBoundingBoxAscent;
          // Follow the actual DOM line breaks and positions, including wrapped case titles.
          let start = 0;
          let end = 0;
          let line: DOMRect | undefined;
          for (const char of text) {
            range.setStart(textNode, end);
            end += char.length;
            range.setEnd(textNode, end);
            const rect = range.getBoundingClientRect();
            if (!rect.width) continue;
            if (line && Math.abs(rect.top - line.top) > 1) {
              context.fillText(
                text.slice(start, end - char.length).trimEnd(),
                line.left - bounds.left,
                line.top - bounds.top + ascent,
              );
              start = end - char.length;
              line = undefined;
            }
            line ??= rect;
          }
          if (line) {
            context.fillText(
              text.slice(start),
              line.left - bounds.left,
              line.top - bounds.top + ascent,
            );
          }
          return samplePixels(
            context,
            width,
            height,
            cell,
            (data, i) => data[i + 3] > 128,
          );
        },
        glyphs: "01#%+*=<>/{}",
        color: () =>
          getComputedStyle(node).getPropertyValue("--phosphor").trim(),
        cell: () => {
          const size = Number.parseFloat(getComputedStyle(node).fontSize);
          return Math.max(2, Math.round(size / 16));
        },
        restOpacity: 0.87,
        assembly: played.current ? false : { duration: 1100, stagger: 180 },
      });
      unregisterIdle = registerIdleHeading(field.twitch);
      played.current = true;
      node.dataset.glyphActive = "";
    };

    void document.fonts.ready.then(() => {
      if (disposed) return;
      if (played.current) {
        activate();
        return;
      }
      registerScrollTrigger();
      trigger = ScrollTrigger.create({
        trigger: node,
        start: "top 96%",
        once: true,
        onEnter: activate,
      });
      if (trigger.progress > 0) activate();
    });

    return () => {
      disposed = true;
      trigger?.kill();
      unregisterIdle?.();
      field?.destroy();
      delete node.dataset.glyphActive;
    };
  }, [motion, text]);

  return (
    <Heading
      ref={heading}
      id={id}
      className={className ? `${styles.heading} ${className}` : styles.heading}
    >
      <span ref={copy} className={styles.copy}>
        {text}
      </span>
      {motion && (
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      )}
    </Heading>
  );
}
