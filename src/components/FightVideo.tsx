"use client";

import { useEffect, useRef, useState } from "react";
import type { RoboticsVideo } from "@/content/robotics";

export function FightVideo({ src, poster, width, height }: RoboticsVideo) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const held = useRef(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const element = video.current!;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) element.pause();
        else if (!held.current) void element.play().catch(() => {});
      },
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <figure className="fight-video">
      <video
        ref={video}
        src={src}
        poster={poster}
        width={width}
        height={height}
        muted
        loop
        playsInline
        preload="none"
        aria-label="Combat robots fighting in the COMFEST'24 Robowar arena"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        className="button"
        onClick={() => {
          held.current = playing;
          if (playing) video.current!.pause();
          else void video.current!.play();
        }}
      >
        {playing ? "Pause video" : "Play video"}
      </button>
    </figure>
  );
}
