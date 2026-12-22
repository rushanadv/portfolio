"use client";

import { gsap } from "gsap";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { site } from "@/content/site";
import { sceneIndex, scenes } from "@/content/scenes";
import {
  changeSong,
  currentSong,
  guestSong,
  music,
  passTo,
  play,
  soundOn,
  subscribeSound,
  type Song,
} from "@/lib/sound";
import { isVideo } from "@/lib/guest";
import { pinScene, stage } from "@/lib/stage";
import { EarphonesButton } from "./Music";
import { Roll } from "./Roll";
import { GuestSong } from "./GuestSong";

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

/** The narrowest way to set these phrases, each on lines of its own. */
function wrap(phrases: string[], most: number) {
  for (let width = 6; ; width++) {
    const lines = phrases.flatMap((phrase) =>
      phrase.split(/\s+/).reduce<string[]>((lines, word) => {
        const longer = `${lines.at(-1)} ${word}`;
        if (lines.length && widthOf(longer) <= width)
          return [...lines.slice(0, -1), longer];
        return [...lines, word];
      }, []),
    );
    if (lines.length <= most) return lines;
  }
}

/**
 * The song that plays is the poster, and the other a line beside it. Long
 * names are set smaller, on as many lines as keep them largest.
 */
function setTitle(title: string, big: boolean) {
  const room = (lines: string[]) => 11 / Math.max(...lines.map(widthOf));
  if (!big)
    return {
      lines: [title],
      fit: Math.max(0.24, Math.min(0.42, room([title]))),
    };
  if (widthOf(title) <= 15)
    return { lines: [title], fit: Math.min(1, room([title])) };
  // A new line says as much as the dash between artist and song.
  const phrases = title
    .trim()
    .split(/\s+[-–]\s+(.+)/)
    .filter(Boolean);
  return [2, 3, 4]
    .map((most) => {
      const lines = wrap(phrases, most);
      return { lines, fit: Math.min([0.66, 0.5, 0.4][most - 2], room(lines)) };
    })
    .reduce((best, next) => (next.fit > best.fit ? next : best));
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
  const video = chosen === "guest" && !!guest && isVideo(guest.path);
  /** A video plays only here, where it can be seen. It waits for them. */
  const left = useRef(false);
  const songs: { id: Song; title: string; mood: string }[] = [
    { id: "late", title: "Late shift", mood: "Lo-fi, for slow evenings" },
    {
      id: "guest",
      title: guest?.title ?? "Your song",
      mood: guest
        ? isVideo(guest.path)
          ? "From YouTube"
          : "From Spotify"
        : "Paste a link below",
    },
  ];

  useEffect(() => {
    const show = () => {
      const element = dialog.current!;
      if (element.open) return;
      if (left.current) passTo("guest");
      element.showModal();
      const [mine, theirs] = list.current!.querySelectorAll("button");
      (currentSong() === "guest" ? theirs : mine).focus();
      document.documentElement.toggleAttribute("data-station", true);
      stage.station = true;
      setOpen(true);
    };
    listeners.add(show);
    return () => void listeners.delete(show);
  }, []);

  // Going back in the browser leaves the station too.
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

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
    left.current = video;
    if (video) passTo("late");
  };

  // Everything in the column glides from where it was to its new place.
  const places = useRef<{ x: number; y: number; size: number }[]>([]);
  useLayoutEffect(() => {
    if (!open) return;
    const parts = gsap.utils.toArray<HTMLElement>(
      ".station-song, .station-link form",
      dialog.current,
    );
    const measure = () => {
      gsap.killTweensOf(parts);
      gsap.set(parts, { clearProps: "transform" });
      places.current = parts.map((part) => {
        const { left, bottom } = part.getBoundingClientRect();
        const size = parseFloat(getComputedStyle(part).fontSize);
        return { x: left, y: bottom, size };
      });
    };
    const before = places.current;
    measure();
    if (before.length && document.documentElement.classList.contains("exp"))
      parts.forEach((part, i) => {
        const [from, to] = [before[i], places.current[i]];
        gsap.from(part, {
          x: from.x - to.x,
          y: from.y - to.y,
          scale: from.size / to.size,
          transformOrigin: "0 100%",
          duration: 0.8,
          ease: "expo.out",
          clearProps: "transform",
        });
      });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, chosen, guest]);
  useEffect(() => {
    if (!open) places.current = [];
  }, [open]);

  // The song also changes by itself, when the visitor's ends.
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
            const { lines, fit } = setTitle(title, id === chosen);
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
                  <span
                    className="station-song"
                    data-small={id !== chosen || undefined}
                  >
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
        <GuestSong />
      </div>
    </dialog>
  );
}
