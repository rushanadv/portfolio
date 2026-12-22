"use client";

import { gsap } from "gsap";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { site } from "@/content/site";
import { songs } from "@/content/songs";
import {
  changeSong,
  currentSong,
  music,
  play,
  preload,
  soundOn,
  subscribeSound,
} from "@/lib/sound";
import { pinScene, stage } from "@/lib/stage";
import { EarphonesButton } from "./Music";
import { Roll } from "./Roll";

const listeners = new Set<() => void>();
/** Opens the song station over whatever page is on screen. */
export const openStation = () => listeners.forEach((listener) => listener());

/** Songs as big as the face that listens to them. */
export function Station() {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const chosen = useSyncExternalStore(
    subscribeSound,
    currentSong,
    () => songs[0].id,
  );
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  const pathname = usePathname();
  const song = songs.find(({ id }) => id === chosen)!;

  useEffect(() => {
    const show = () => {
      const element = dialog.current!;
      if (element.open) return;
      element.showModal();
      list.current!.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
      document.documentElement.toggleAttribute("data-station", true);
      stage.station = true;
      pinScene(`song-${currentSong()}`, { soft: false });
      setOpen(true);
    };
    listeners.add(show);
    return () => void listeners.delete(show);
  }, []);

  // Going back in the browser leaves the station too.
  useEffect(() => dialog.current?.close(), [pathname]);

  // The bars beside the song that plays move with what is heard.
  useEffect(() => {
    if (!open) return;
    const tick = () => {
      const levels = [music.bass, music.mid, music.high, music.mid];
      list.current
        ?.querySelectorAll<HTMLElement>("[aria-pressed=true] i")
        .forEach((bar, i) => {
          bar.style.scale = `1 ${(0.12 + levels[i] * 0.88).toFixed(3)}`;
        });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [open]);

  const closed = () => {
    if (!stage.station) return;
    stage.station = false;
    document.documentElement.toggleAttribute("data-station", false);
    const page = document.querySelector<HTMLElement>("[data-pin]");
    pinScene(page?.dataset.pin ?? null, { soft: false });
    setOpen(false);
  };

  const pick = (id: string) => {
    if (id !== chosen) void play("morph", 0.4);
    changeSong(id);
    pinScene(`song-${id}`, { soft: false });
  };

  /** Up and down go through the songs, as on any player. */
  const walk = (event: React.KeyboardEvent) => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    const buttons = [...list.current!.querySelectorAll("button")];
    const next = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons.at((next + way) % buttons.length)?.focus();
  };

  return (
    <dialog
      ref={dialog}
      className="station"
      aria-labelledby="station-title"
      data-sound=""
      data-lenis-prevent=""
      style={{ "--own-ground": song.ground } as React.CSSProperties}
      onClose={closed}
    >
      <Image
        className="station-still"
        src={site.portrait}
        alt=""
        width={960}
        height={960}
        sizes="50vw"
      />
      <div className="station-top">
        <h2 id="station-title">
          Pick a song.
          <br />
          I’ll listen along.
        </h2>
        <form method="dialog" className="music">
          <EarphonesButton />
          <button className="button">
            <Roll>Close</Roll>
          </button>
        </form>
      </div>
      <ul ref={list} onKeyDown={walk}>
        {songs.map(({ id, title, mood, file }, i) => (
          <li key={id} style={{ "--i": i } as React.CSSProperties}>
            <button
              type="button"
              aria-pressed={id === chosen && on}
              onPointerEnter={() => preload([file])}
              onFocus={() => open && preload([file])}
              onClick={() => pick(id)}
            >
              <span className="station-song">{title}</span>
              <span className="station-mood">
                <span className="sound-bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                {mood}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
