"use client";

import { useEffect, useRef } from "react";

import { createGlyphField, sampleText } from "@/lib/glyphField";

export function GlyphText({ text, label }: { text: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<ReturnType<typeof createGlyphField> | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const glyphField = createGlyphField({
      canvas: canvas.current,
      sampleShape: () => [],
      glyphs: "01#%+*=<>/{}",
      color: () =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--phosphor")
          .trim() || "#6cf6ff",
      cell: (width) => Math.max(6, Math.round(width / 170)),
    });
    field.current = glyphField;
    return () => {
      glyphField.destroy();
      field.current = null;
    };
  }, []);

  useEffect(() => {
    const shape = sampleText(text, "--font-display");
    field.current?.setShape(shape);
    const fonts = document.fonts;
    if (fonts.status === "loaded") return;
    let current = true;
    void fonts.ready.then(() => {
      if (current) field.current?.setShape(shape);
    });
    return () => {
      current = false;
    };
  }, [text]);

  return (
    <div className="glyph-text">
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}
