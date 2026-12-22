"use client";

import { gsap } from "gsap";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { site } from "@/content/site";
import { sceneIndex, scenes } from "@/content/scenes";
import {
  changeSong,
  currentSong,
  guestSong,
  music,
  play,
  soundOn,
  subscribeSound,
  type Song,
} from "@/lib/sound";
import { pinScene, stage } from "@/lib/stage";
import { EarphonesButton } from "./Music";
import { Roll } from "./Roll";
import { SpotifySong } from "./SpotifySong";

const listeners = new Set<() => void>();
/** Opens the song station over whatever page is on screen. */
export const openStation = () => listeners.forEach((listener) => listener());

/** About how many Latin letters wide this is. Other scripts are wider. */
const widthOf = (text: string) =>
  [...text].reduce(
    (sum, letter) =>
      sum + (letter > "\u2e80" ? 2.4 : letter > "\u0370" ? 1.5 : 1),
    0,
  );

/** Long names are set smaller, on two lines of about the same length. */
function setTitle(title: string) {
  const middle = title.length / 2;
  const spaces = [...title.matchAll(/\s+/g)].map(({ index }) => index);
  const cut = spaces.sort(
    (a, b) => Math.abs(a - middle) - Math.abs(b - middle),
  )[0];
  const lines =
    title.length > 15 && cut
      ? [title.slice(0, cut), title.slice(cut).trim()]
      : [title];
  const longest = Math.max(...lines.map(widthOf));
  return {
    lines,
    fit: Math.min(lines.length > 1 ? 0.58 : 1, 11 / longest),
  };
}

/** Two songs, as big as the face that listens to them. */
export function Station() {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const chosen = useSyncExternalStore(
    subscribeSound,
    currentSong,
    (): Song => "late",
  );
  const guest = useSyncExternalStore(subscribeSound, guestSong, () => null);
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  const pathname = usePathname();
  const songs: { id: Song; title: string; mood: string }[] = [
    { id: "late", title: "Late shift", mood: "Lo-fi, for slow evenings" },
    {
      id: "guest",
      title: guest?.title ?? "Your song",
      mood: guest ? "Your song, from Spotify" : "Paste a link below",
    },
  ];

  useEffect(() => {
    const show = () => {
      const element = dialog.current!;
      if (element.open) return;
      element.showModal();
      list.current!.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
      document.documentElement.toggleAttribute("data-station", true);
      stage.station = true;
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

  // The song also changes by itself, when one from Spotify ends.
  useEffect(() => {
    if (open) pinScene(`song-${chosen}`, { soft: false });
  }, [open, chosen]);

  const pick = (id: Song) => {
    if (id === "guest" && !guest)
      return dialog.current!.querySelector("input")!.focus();
    if (id !== chosen) void play("morph", 0.4);
    changeSong(id);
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
      style={
        {
          "--own-ground": scenes[sceneIndex(`song-${chosen}`)].ground,
        } as React.CSSProperties
      }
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
          Play mine or yours.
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
      <div className="station-songs">
        <ul ref={list} onKeyDown={walk}>
          {songs.map(({ id, title, mood }, i) => {
            const { lines, fit } = setTitle(title);
            return (
              <li
                key={id}
                style={{ "--i": i, "--fit": fit } as React.CSSProperties}
              >
                <button
                  type="button"
                  aria-pressed={id === chosen && on}
                  onClick={() => pick(id)}
                >
                  <span className="station-song">
                    {lines.map((line, i) => (
                      <span key={i}>{line} </span>
                    ))}
                  </span>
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
            );
          })}
        </ul>
        <SpotifySong />
      </div>
    </dialog>
  );
}
