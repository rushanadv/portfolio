"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { AsciiQuality } from "@/components/canvas/AsciiEffect";
import { createAsciiControls, defaultAsciiCharset } from "@/lib/asciiControls";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { isTheme, themes, type Theme } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { torusPoster } from "./torusPoster";
import styles from "./demo.module.css";

function Poster() {
  return (
    <pre aria-hidden="true" className={styles.poster}>
      {torusPoster}
    </pre>
  );
}

const DemoCanvas = dynamic(() => import("./AsciiDemoCanvas"), {
  ssr: false,
  loading: Poster,
});

const TuningPanel =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("./AsciiTuningPanel"), { ssr: false })
    : null;

const themeKeys = Object.keys(themes) as Theme[];

export function AsciiDemo() {
  const controls = useMemo(() => createAsciiControls(), []);
  const [charset, setCharset] = useState(defaultAsciiCharset);
  const [tier, setTier] = useState<GpuTier | null>(null);
  const [quality, setQuality] = useState<AsciiQuality>("full");
  const theme = useSiteStore((state) => state.theme);
  const setTheme = useSiteStore((state) => state.setTheme);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("signal-theme");
      if (isTheme(saved)) setTheme(saved);
    } catch {
      // The default palette is still available.
    }
    const media = [
      matchMedia("(prefers-reduced-motion: reduce)"),
      matchMedia("(max-width: 760px), (pointer: coarse)"),
    ];
    let revision = 0;
    const update = () => {
      const current = ++revision;
      void getGpuTier().then((tier) => {
        if (revision === current) setTier(tier);
      });
    };
    update();
    for (const query of media) query.addEventListener("change", update);
    return () => {
      revision++;
      for (const query of media) query.removeEventListener("change", update);
    };
  }, [setTheme]);

  const interactive = tier === "high" || tier === "mid";

  return (
    <main className={styles.page}>
      <div className={styles.stage}>
        {interactive ? (
          <DemoCanvas
            controls={controls}
            charset={charset}
            light={tier === "mid"}
            onQualityChange={setQuality}
          />
        ) : (
          <Poster />
        )}
      </div>

      <header className={styles.header}>
        <Link
          href="/"
          className={styles.home}
          scroll={false}
          prefetch={false}
          onNavigate={() => window.scrollTo(0, 0)}
        >
          ← SIGNAL
        </Link>
        <div className={styles.palette}>
          <span className={styles.themeLabel}>{themes[theme].label}</span>
          <div className="themes" role="group" aria-label="Phosphor theme">
            {themeKeys.map((key) => (
              <button
                key={key}
                type="button"
                className="theme-dot"
                aria-label={themes[key].label}
                aria-pressed={key === theme}
                style={{ "--dot": themes[key].phosphor } as CSSProperties}
                onClick={() => setTheme(key)}
              >
                <span />
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className={styles.intro} aria-labelledby="ascii-title">
        <div className={styles.copy}>
          <h1 id="ascii-title">
            ASCII
            <br />
            renderer<span>.</span>
          </h1>
          <p>A rotating torus knot rendered as live text.</p>
          <div className={styles.actions}>
            <button
              type="button"
              onClick={() => {
                controls.pulse += 1;
              }}
              disabled={!interactive}
            >
              <span aria-hidden="true">◎</span> Send pulse
            </button>
            <a href="#crt-response">
              Scroll to test CRT <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </section>

      <section
        id="crt-response"
        className={styles.response}
        aria-labelledby="response-title"
      >
        <div className={styles.copy}>
          <h2 id="response-title">CRT response</h2>
          <p>
            Move to reveal more detail. Sweep the pointer to scramble glyphs,
            click to send a shockwave, and scroll to vary RGB separation.
          </p>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>Torus knot / ASCII</span>
        <span role="status">
          <i aria-hidden="true" />
          {tier === "static" || tier === "2d"
            ? "Static preview"
            : tier === null
              ? "Loading"
              : quality === "reduced"
                ? "Reduced quality"
                : tier === "mid"
                  ? "Lightweight rendering"
                  : "Live rendering"}
        </span>
      </footer>

      {TuningPanel && interactive && (
        <TuningPanel
          controls={controls}
          charset={charset}
          setCharset={setCharset}
        />
      )}
    </main>
  );
}
