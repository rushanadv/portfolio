"use client";

import { useEffect, useRef, useState } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Reads a few harmless facts about this device. Nothing leaves the browser. */
function scanVisitor(): [string, string][] {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  };
  let gpu = "unknown";
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    if (gl && info)
      gpu = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
        .replace(/^ANGLE \((.*)\)$/, "$1")
        .split(",")
        .slice(0, 2)
        .join(",")
        .slice(0, 34);
  } catch {}
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Unknown";
  return [
    ["browser", browser],
    ["cores", String(navigator.hardwareConcurrency || "?")],
    ["memory", nav.deviceMemory ? `${nav.deviceMemory} GB+` : "classified"],
    ["gpu", gpu],
    ["display", `${screen.width}×${screen.height} @${devicePixelRatio}x`],
    ["timezone", Intl.DateTimeFormat().resolvedOptions().timeZone],
    ["language", navigator.language],
    ["network", nav.connection?.effectiveType ?? "unknown"],
    ["input", matchMedia("(pointer: coarse)").matches ? "touch" : "mouse"],
    ["verdict", "worthy"],
  ];
}

const hex = "0123456789ABCDEF";

/** Extra layers on top of the boot screen: visitor scan, hex stream, frame, signal meter. */
export function BootExtras({
  progress,
  ready,
  melting,
}: {
  progress: number;
  ready: boolean;
  melting: boolean;
}) {
  const [facts, setFacts] = useState<[string, string][]>([]);
  const [shown, setShown] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const stream = useRef<HTMLPreElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFacts(scanVisitor());
    const quiet = calm();
    const started = performance.now();
    const clock = window.setInterval(
      () => setElapsed((performance.now() - started) / 1000),
      100,
    );
    let line = 0;
    const reveal = window.setInterval(
      () => {
        line += 1;
        setShown(line);
        if (line >= 10) window.clearInterval(reveal);
      },
      quiet ? 0 : 260,
    );
    // Scrolling hex dump down the right edge.
    let seed = 7;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const lines: string[] = [];
    const dump = window.setInterval(
      () => {
        const address = (0x7f3a00 + lines.length * 16)
          .toString(16)
          .toUpperCase();
        let row = `${address}  `;
        for (let i = 0; i < 8; i += 1)
          row +=
            hex[Math.floor(rand() * 16)] + hex[Math.floor(rand() * 16)] + " ";
        lines.push(row);
        if (lines.length > 40) lines.shift();
        if (stream.current) stream.current.textContent = lines.join("\n");
      },
      quiet ? 1000 : 70,
    );
    // Mouse speed adds an RGB split to the boot text.
    const host = root.current?.parentElement;
    let last = { x: 0, y: 0, t: 0 };
    let split = 0;
    let frame = 0;
    const move = (event: PointerEvent) => {
      const now = performance.now();
      const speed =
        Math.hypot(event.clientX - last.x, event.clientY - last.y) /
        Math.max(1, now - last.t);
      last = { x: event.clientX, y: event.clientY, t: now };
      split = Math.min(6, split + speed * 1.6);
    };
    const decay = () => {
      split *= 0.88;
      host?.style.setProperty("--boot-split", `${split.toFixed(2)}px`);
      frame = requestAnimationFrame(decay);
    };
    if (!quiet) {
      window.addEventListener("pointermove", move);
      frame = requestAnimationFrame(decay);
    }
    return () => {
      window.clearInterval(clock);
      window.clearInterval(reveal);
      window.clearInterval(dump);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      host?.style.removeProperty("--boot-split");
    };
  }, []);

  const bars = Math.round(progress * 8);
  const time = new Date(elapsed * 1000).toISOString().slice(14, 21);
  return (
    <div
      className="boot-extras"
      ref={root}
      data-ready={ready}
      data-melting={melting}
      aria-hidden="true"
    >
      <span className="boot-corner tl" />
      <span className="boot-corner tr" />
      <span className="boot-corner bl" />
      <span className="boot-corner br" />
      <p className="boot-rec">
        <b>●</b> REC {time}
      </p>
      <aside className="boot-scan">
        <h4>VISITOR SCAN</h4>
        <dl>
          {facts.slice(0, shown).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <small>local only · nothing leaves your browser</small>
      </aside>
      <pre className="boot-hex" ref={stream} />
      <div className="boot-signal">
        <span>SIGNAL</span>
        <span className="boot-bars">
          {Array.from({ length: 8 }, (_, i) => (
            <i
              key={i}
              data-on={i < bars}
              style={{ height: `${4 + i * 3}px` }}
            />
          ))}
        </span>
        <span>{Math.round(progress * 100)}%</span>
      </div>
      <div className="boot-pulse" />
    </div>
  );
}
