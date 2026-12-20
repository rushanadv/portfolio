"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { RoboticsMedia, RoboticsVideo } from "@/content/robotics";
import { useSiteStore } from "@/store/useSiteStore";
import { FightMonitorMotion } from "./FightMonitorMotion";
import styles from "./robotics.module.css";

export function RobotPhoto({ photo }: { photo: RoboticsMedia }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <figure className={styles.photo}>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-label={`Enlarge photo: ${photo.alt}`}
        data-cursor="inspect"
        onClick={() => dialog.current?.showModal()}
      >
        <Image
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          sizes="(max-width: 760px) 85vw, 35vw"
        />
      </button>
      <dialog
        ref={dialog}
        className={styles.photoDialog}
        aria-label="Robotics photo"
        onClose={() => button.current?.focus({ preventScroll: true })}
      >
        <form method="dialog">
          <button type="submit">[ Close ]</button>
        </form>
        <Image
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          sizes="90vw"
        />
      </dialog>
    </figure>
  );
}

export function FightVideo({ video }: { video: RoboticsVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const visible = useRef(false);
  const preference = useRef<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const live = useSiteStore((state) => state.introState === "live");
  const noFlash = useSiteStore((state) => state.noFlash);

  useEffect(() => {
    const node = ref.current;
    if (!node || !live) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const wantsPlayback = preference.current ?? (!reduce.matches && !noFlash);
      if (wantsPlayback && visible.current && !document.hidden) {
        void node.play().catch(() => {});
      } else {
        node.pause();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.intersectionRatio >= 0.15;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    reduce.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      visible.current = false;
      reduce.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      node.pause();
    };
  }, [live, noFlash]);

  return (
    <div className={styles.video}>
      <div className={styles.screen}>
        <FightMonitorMotion />
        <video
          ref={ref}
          src={video.src}
          poster={video.poster}
          width={video.width}
          height={video.height}
          muted
          loop
          playsInline
          preload="none"
          aria-label="COMFEST combat robot fight footage"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <span className={styles.noise} data-fight-noise="" aria-hidden="true" />
      </div>
      <button
        type="button"
        data-cursor="play"
        data-magnet=""
        onClick={() => {
          const node = ref.current;
          if (!node) return;
          preference.current = node.paused;
          if (node.paused && visible.current) void node.play().catch(() => {});
          else node.pause();
        }}
      >
        {playing ? "[ Pause fight video ]" : "[ Play fight video ]"}
      </button>
    </div>
  );
}
