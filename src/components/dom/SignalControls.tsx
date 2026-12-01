"use client";

import { useSiteStore } from "@/store/useSiteStore";
import { themes, type Theme } from "@/lib/themes";
import { playCue, stopCue } from "@/lib/audio";

const themeKeys = Object.keys(themes) as Theme[];

export function SignalControls({ gate = false }: { gate?: boolean }) {
  const theme = useSiteStore((state) => state.theme);
  const sound = useSiteStore((state) => state.soundOn);
  const setTheme = useSiteStore((state) => state.setTheme);
  const setSound = useSiteStore((state) => state.setSound);

  return (
    <div className={gate ? "gate-controls" : "hud-controls"}>
      <div className="themes" role="group" aria-label="Phosphor theme">
        {themeKeys.map((key) => (
          <button
            key={key}
            type="button"
            className="theme-dot"
            aria-label={themes[key].label}
            aria-pressed={key === theme}
            style={{ "--dot": themes[key].phosphor } as React.CSSProperties}
            onClick={() => {
              setTheme(key);
              if (sound) playCue();
            }}
          >
            <span />
          </button>
        ))}
      </div>
      <button
        type="button"
        className={gate ? "gate-sound" : "sound"}
        aria-label="Sound"
        aria-pressed={sound}
        onClick={() => {
          setSound(!sound);
          if (sound) stopCue();
          else playCue();
        }}
      >
        {gate ? (
          <>
            <span aria-hidden="true">{sound ? "[>))]" : "[> x]"}</span>
            <span className="gate-eq" aria-hidden="true">
              {["|", ":", "|", "."].map((glyph, index) => (
                <i key={index}>{glyph}</i>
              ))}
            </span>
          </>
        ) : (
          <>
            <span aria-hidden="true">{sound ? "♪" : "×"}</span>{" "}
            <span className="sound-label">SND {sound ? "ON" : "OFF"}</span>
          </>
        )}
      </button>
    </div>
  );
}
