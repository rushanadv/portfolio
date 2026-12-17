"use client";

import { useEffect, useRef } from "react";
import { onScrollFrame } from "@/lib/lenis";
import { createSoundAnalyser, setSoundEnabled } from "@/lib/v4/sound";
import { useV4 } from "@/lib/v4/store";

const barCount = 16;
const bars = Array.from({ length: barCount }, (_, index) => index);

export function ReelChrome() {
  const sound = useV4((state) => state.sound);
  const meter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (
      !sound ||
      !meter.current ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const source = createSoundAnalyser();
    if (!source) return;

    const elements = meter.current.children;
    const samples = new Float32Array(source.analyser.fftSize);
    const lengths = new Float32Array(barCount);
    const span = samples.length / barCount;
    let last = 0;
    const stop = onScrollFrame((seconds) => {
      if (document.hidden || seconds - last < 1 / 30) return;
      last = seconds;
      source.analyser.getFloatTimeDomainData(samples);
      for (let i = 0; i < barCount; i++) {
        let peak = 0;
        for (let j = i * span; j < (i + 1) * span; j++) {
          peak = Math.max(peak, Math.abs(samples[j]));
        }
        lengths[i] += (Math.min(1, 0.11 + peak * 23) - lengths[i]) * 0.38;
        (elements[i] as HTMLElement).style.transform = `scaleY(${lengths[i]})`;
      }
    });
    return () => {
      stop();
      source.disconnect();
      for (const element of elements)
        (element as HTMLElement).style.removeProperty("transform");
    };
  }, [sound]);

  return (
    <div className="v4-reel-chrome">
      <button
        type="button"
        className="v4-reel-sound"
        aria-pressed={sound}
        onClick={() => {
          setSoundEnabled(!sound);
          useV4.getState().setSound(!sound);
        }}
      >
        <span ref={meter} className="v4-reel-meter" aria-hidden="true">
          {bars.map((index) => (
            <i key={index} />
          ))}
        </span>
        <span>{sound ? "Sound on" : "Sound off"}</span>
      </button>
      <a href="#contact" className="v4-reel-contact-tab">
        Let&apos;s talk <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}
