"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { site } from "@/content/site";
import { setSound } from "@/lib/sound";
import { enter, stage, subscribeEnter } from "@/lib/stage";
import { Roll } from "./Roll";
import { openStation } from "./Station";

export function Hero() {
  const entered = useSyncExternalStore(
    subscribeEnter,
    () => stage.entered,
    () => false,
  );
  return (
    <section
      id="top"
      className="hero"
      data-scene="hero"
      data-ground="night"
      aria-labelledby="hero-name"
    >
      <div
        className="hero-stage"
        data-act="hero"
        data-on=""
        suppressHydrationWarning
      >
        <Image
          className="hero-still"
          src={site.portrait}
          alt={`Portrait of ${site.name}`}
          width={960}
          height={960}
          sizes="(max-width: 700px) 100vw, 70vh"
          priority
        />
        <div className="hero-top">
          <p className="hero-line">{site.headline}</p>
          <p className="hero-role">
            {site.role}
            <br />
            Open to {site.openTo}
          </p>
        </div>
        <h1 id="hero-name" className="hero-name">
          <span className="clip">
            <span>Rushan</span>
          </span>{" "}
          <span className="clip">
            <span>Advani</span>
          </span>
        </h1>
        <div className="hero-foot" data-entered={entered || undefined}>
          <div className="hero-enter" inert={entered}>
            <button
              type="button"
              className="button"
              data-sound=""
              onClick={() => {
                setSound(true);
                enter();
              }}
            >
              <Roll>Enter with sound</Roll>
            </button>
            <button
              type="button"
              className="text-button"
              data-sound=""
              onClick={() => {
                setSound(false);
                enter();
              }}
            >
              Enter in silence
            </button>
          </div>
          <div className="hero-scroll" inert={!entered}>
            <a href="#about">
              {site.tagline} <span aria-hidden="true">↓</span>
            </a>
            <button
              type="button"
              className="text-button"
              aria-haspopup="dialog"
              onClick={openStation}
            >
              Change the song
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
