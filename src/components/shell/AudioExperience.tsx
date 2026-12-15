"use client";

import { useEffect, useState } from "react";
import { bindAudioLifecycle, subscribeCaptions } from "@/lib/audio";

export function AudioExperience() {
  const [caption, setCaption] = useState<{
    text: string;
    duration: number;
  } | null>(null);
  const [visible, setVisible] = useState("");
  useEffect(bindAudioLifecycle, []);
  useEffect(() => subscribeCaptions(setCaption), []);
  useEffect(() => {
    if (!caption) {
      setVisible("");
      return;
    }
    const letters = Array.from(caption.text);
    const start = performance.now();
    const speed = Math.min(
      43,
      Math.max(15, (caption.duration * 650) / letters.length),
    );
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(caption.text);
      return;
    }
    setVisible(letters[0] ?? "");
    const timer = window.setInterval(() => {
      const count = Math.min(
        letters.length,
        1 + Math.floor((performance.now() - start) / speed),
      );
      setVisible(letters.slice(0, count).join(""));
      if (count === letters.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [caption]);

  return (
    <div className="voice-captions" role="status">
      {caption && (
        <>
          <span className="sr-only">{caption.text}</span>
          <span aria-hidden="true">{visible}</span>
        </>
      )}
    </div>
  );
}
