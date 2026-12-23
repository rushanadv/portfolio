"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  music,
  seekSong,
  setSound,
  songTime,
  soundOn,
  subscribeSound,
} from "@/lib/sound";

const clock = (seconds: number) => {
  const [hours, minutes, rest] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    String(Math.floor(seconds % 60)).padStart(2, "0"),
  ];
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
};

/** Pause, time and timeline, the same for every song wherever it comes from. */
export function SongControls({ open }: { open: boolean }) {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLInputElement>(null);
  const passed = useRef<HTMLSpanElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  const held = useRef(false);

  const show = (at: number, length: number) => {
    const range = line.current!;
    range.disabled = !length;
    range.max = String(Math.max(1, Math.floor(length)));
    range.value = String(Math.floor(at));
    range.style.setProperty("--at", `${length ? (at / length) * 100 : 0}%`);
    range.setAttribute("aria-valuetext", `${clock(at)} of ${clock(length)}`);
    passed.current!.textContent = clock(at);
    total.current!.textContent = length ? clock(length) : "";
  };

  // The page is only touched when a second has passed.
  useEffect(() => {
    if (!open) return;
    const bars = [...root.current!.querySelectorAll<HTMLElement>("i")];
    let shown = "";
    const tick = () => {
      const levels = [music.bass, music.mid, music.high, music.mid];
      bars.forEach((bar, i) => {
        bar.style.scale = `1 ${(0.12 + levels[i] * 0.88).toFixed(3)}`;
      });
      if (held.current) return void (shown = "");
      const { at, length: exact } = songTime();
      const length = Math.round(exact);
      const next = `${Math.floor(at)} ${Math.floor(length)}`;
      if (next === shown) return;
      shown = next;
      show(at, length);
    };
    tick();
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [open]);

  const drop = () => {
    if (!held.current) return;
    held.current = false;
    seekSong(Number(line.current!.value));
  };

  return (
    <div ref={root} className="station-controls">
      <button
        type="button"
        aria-label={on ? "Pause" : "Play"}
        onClick={() => setSound(!on)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d={
              on ? "M3 2h3.6v12H3zM9.4 2H13v12H9.4z" : "M3.5 1.6 14 8 3.5 14.4z"
            }
          />
        </svg>
      </button>
      <span ref={passed} className="station-time" aria-hidden="true">
        0:00
      </span>
      <span ref={total} className="station-length" aria-hidden="true" />
      <span className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <input
        ref={line}
        type="range"
        min={0}
        defaultValue={0}
        aria-label="Place in the song"
        onChange={(event) => {
          held.current = true;
          show(Number(event.target.value), Math.round(songTime().length));
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
        onKeyUp={drop}
        onBlur={drop}
      />
    </div>
  );
}
