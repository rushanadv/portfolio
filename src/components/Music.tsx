"use client";

import { useSyncExternalStore } from "react";
import { equip, subscribeSound, wearing } from "@/lib/sound";
import { scenes } from "@/content/scenes";
import { stage } from "@/lib/stage";
import { Roll } from "./Roll";
import { openStation } from "./Station";

function Note() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 12.2V3.4l7-1.6v8.8" />
      <circle cx="4.2" cy="12.2" r="1.9" />
      <circle cx="11.2" cy="10.6" r="1.9" />
    </svg>
  );
}

function Buds() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.6 5.4v2.2c0 2.6 4.4 2.6 4.4 5.2V16M12.4 5.4v2.2c0 2.6-4.4 2.6-4.4 5.2" />
      <circle cx="3.6" cy="3.4" r="2.2" />
      <circle cx="12.4" cy="3.4" r="2.2" />
    </svg>
  );
}

export function EarphonesButton() {
  const worn = useSyncExternalStore(subscribeSound, wearing, () => false);
  const label = worn ? "Remove earphones" : "Equip earphones";
  const press = () => {
    equip(!worn);
    // Where the face is not on stage, go and see it happen.
    const face = scenes[stage.from].shape === "portrait" && stage.fade > 0.5;
    if (!worn && !face) openStation();
  };
  return (
    <button
      type="button"
      className="chip"
      data-worn={worn || undefined}
      onClick={press}
    >
      <Buds />
      <Roll>{label}</Roll>
    </button>
  );
}

/** The way to the songs, with the earphones beside it. */
export function MusicButtons({ className }: { className: string }) {
  return (
    <div className={`music ${className}`}>
      <button
        type="button"
        className="chip chip-full"
        aria-haspopup="dialog"
        onClick={openStation}
      >
        <Note />
        <Roll>Change music</Roll>
      </button>
      <EarphonesButton />
    </div>
  );
}
