"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  bringSong,
  currentSong,
  followPlayer,
  guestSong,
  holdPlayer,
  reopenPlayer,
  subscribeSound,
} from "@/lib/sound";
import {
  findSong,
  isVideo,
  playerState,
  playerUrl,
  readLink,
  signInUrl,
  silentPlayer,
  songUrl,
} from "@/lib/guest";
import { Roll } from "./Roll";

const notes = {
  "": "",
  looking: "Finding your song",
  unknown:
    "That is not a song I can open. In Spotify or YouTube, press Share and copy the link.",
  offline: "There was no answer. Try again in a moment.",
};

/** Paste a link from Spotify or YouTube, and that site's player plays the song. */
export function GuestSong() {
  const [note, setNote] = useState<keyof typeof notes>("");
  const [stuck, setStuck] = useState(false);
  const [asked, setAsked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(0);
  /** How often they went to sign in and came back. Each time needs a new player. */
  const [returns, setReturns] = useState(0);
  const away = useRef(false);
  const guest = useSyncExternalStore(subscribeSound, guestSong, () => null);
  const chosen =
    useSyncExternalStore(subscribeSound, currentSong, () => "late") === "guest";
  const player = useSyncExternalStore(
    subscribeSound,
    playerState,
    silentPlayer,
  );
  // A song kept from an earlier visit loads only once it is picked.
  if (chosen && !asked) setAsked(true);
  const path = asked ? guest?.path : undefined;

  useEffect(() => {
    if (path) return followPlayer(frame.current!, path);
  }, [path, returns]);

  useEffect(() => {
    const back = () => {
      if (document.hidden || !away.current) return;
      away.current = false;
      reopenPlayer();
      setReturns((count) => count + 1);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);

  // Some browsers want the press to be on the player itself.
  const waiting = chosen && !player.started;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setStuck(true), 7000);
    return () => {
      clearTimeout(timer);
      setStuck(false);
    };
  }, [waiting, path, returns]);

  const bring = async (text: string) => {
    if (!text.trim()) return input.current!.focus();
    const turn = ++latest.current;
    setNote("looking");
    const found = await findSong(text);
    if (turn !== latest.current) return;
    if (typeof found === "string") return setNote(found);
    setNote("");
    input.current!.value = "";
    bringSong(found);
  };

  const hint =
    notes[note] ||
    (chosen && stuck && !player.failed
      ? "Press play on the player to start it."
      : chosen && path && isVideo(path) && !player.failed
        ? "It plays while this is open."
        : "");
  const blocked = !notes[note] && chosen && player.failed && path;
  const preview = !hint && chosen && player.preview && path;

  return (
    <div
      className="station-link"
      data-from={
        chosen && path ? (isVideo(path) ? "youtube" : "spotify") : undefined
      }
    >
      {path && (
        <iframe
          key={`${path} ${returns}`}
          ref={frame}
          src={playerUrl(path)}
          title={isVideo(path) ? "YouTube player" : "Spotify player"}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media"
          hidden={!chosen}
        />
      )}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void bring(input.current!.value);
        }}
      >
        <label htmlFor="song-link">Paste a Spotify or YouTube link</label>
        <div>
          <input
            ref={input}
            id="song-link"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={
              chosen ? "Paste another link" : "Paste a Spotify or YouTube link"
            }
            aria-describedby="song-note"
            aria-invalid={note === "unknown" || undefined}
            onInput={() => note !== "looking" && setNote("")}
            onPaste={(event) => {
              // A whole link needs no second press.
              const text = event.clipboardData.getData("text");
              if (!readLink(text)) return;
              event.preventDefault();
              input.current!.value = text.trim();
              void bring(text);
            }}
          />
          <button>
            <Roll>Play it</Roll>
          </button>
        </div>
      </form>
      <p id="song-note" role="status">
        {hint}
        {blocked && (
          <>
            YouTube only plays this one on its own site.{" "}
            <a href={songUrl(path)} target="_blank" rel="noopener">
              Open it on YouTube
            </a>
          </>
        )}
        {preview &&
          (returns ? (
            <>
              Still a preview. Your browser may be keeping Spotify’s cookies
              out.{" "}
              <a href={songUrl(path)} target="_blank" rel="noopener">
                Open it in Spotify
              </a>
            </>
          ) : (
            <>
              This is Spotify’s preview.{" "}
              <a
                href={signInUrl(path)}
                target="_blank"
                rel="noopener"
                onClick={() => {
                  away.current = true;
                  holdPlayer();
                }}
              >
                Sign in to Spotify
              </a>{" "}
              to hear all of it.
            </>
          ))}
      </p>
    </div>
  );
}
