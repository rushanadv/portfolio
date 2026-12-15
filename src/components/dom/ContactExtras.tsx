"use client";

import { useEffect, useRef, useState } from "react";
import { site, socialLinks } from "@/content/site";
import { playCue, playSound } from "@/lib/audio";

const glyphs = "01{}[]<>/#%+=$&@";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Shoots a stream of glyphs from an element up and off the top of the screen. */
function launchRocket(from: HTMLElement) {
  if (calm()) return;
  const rect = from.getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  for (let i = 0; i < 28; i += 1) {
    const span = document.createElement("span");
    span.textContent = glyphs[(i * 7) % glyphs.length];
    Object.assign(span.style, {
      position: "fixed",
      left: `${originX + ((i % 5) - 2) * 6}px`,
      top: `${originY}px`,
      zIndex: "9999",
      pointerEvents: "none",
      color: "var(--phosphor)",
      fontFamily: "monospace",
      textShadow: "0 0 10px var(--phosphor)",
    });
    document.body.append(span);
    const drift = ((i % 7) - 3) * 14;
    span
      .animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          {
            transform: `translate(${drift}px, ${-originY - 60}px) scale(${
              0.6 + (i % 3) * 0.5
            })`,
            opacity: 0,
          },
        ],
        {
          duration: 700 + (i % 9) * 70,
          delay: i * 18,
          easing: "cubic-bezier(0.3, 0, 0.7, 1)",
          fill: "forwards",
        },
      )
      .finished.then(() => span.remove())
      .catch(() => span.remove());
  }
}

function burst(from: HTMLElement) {
  if (calm()) return;
  const rect = from.getBoundingClientRect();
  for (let i = 0; i < 8; i += 1) {
    const span = document.createElement("span");
    Object.assign(span.style, {
      position: "fixed",
      left: `${rect.left + rect.width / 2}px`,
      top: `${rect.top + rect.height / 2}px`,
      width: "5px",
      height: "5px",
      borderRadius: "50%",
      zIndex: "9999",
      pointerEvents: "none",
      background: "var(--phosphor)",
    });
    document.body.append(span);
    const angle = (i / 8) * Math.PI * 2;
    span
      .animate(
        [
          { transform: "translate(0,0)", opacity: 1 },
          {
            transform: `translate(${Math.cos(angle) * 36}px, ${
              Math.sin(angle) * 36
            }px) scale(0.3)`,
            opacity: 0,
          },
        ],
        {
          duration: 520,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "forwards",
        },
      )
      .finished.then(() => span.remove())
      .catch(() => span.remove());
  }
}

const channels = [
  { label: "Email", href: `mailto:${site.email}`, external: false },
  ...socialLinks
    .filter(({ label }) => label === "GitHub" || label === "LinkedIn")
    .map(({ label, href }) => ({ label, href, external: true })),
];

export function ContactExtras() {
  const [copied, setCopied] = useState(false);
  const [ping, setPing] = useState<number | null>(null);
  const copy = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    const measure = async () => {
      const start = performance.now();
      try {
        await fetch("/icon.svg", { cache: "no-store" });
        if (!cancelled) setPing(Math.round(performance.now() - start));
      } catch {
        if (!cancelled) setPing(null);
      }
    };
    void measure();
    const timer = window.setInterval(measure, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="contact-extras">
      <ul className="transmit-list" aria-label="Ways to reach me">
        {channels.map(({ label, href, external }) => (
          <li key={label}>
            <a
              className="transmit"
              data-magnet
              data-cursor="send"
              href={href}
              {...(external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              onPointerEnter={() => playSound("key-tick")}
              onClick={(event) => {
                playCue();
                launchRocket(event.currentTarget);
              }}
            >
              <span>TRANSMIT</span>
              <strong>{label}</strong>
              <span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
        <li>
          <button
            type="button"
            ref={copy}
            className="transmit"
            data-magnet
            data-cursor="copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(site.email);
              } catch {
                return;
              }
              setCopied(true);
              playCue();
              if (copy.current) burst(copy.current);
              window.setTimeout(() => setCopied(false), 1800);
            }}
          >
            <span>COPY</span>
            <strong>{copied ? "✓ copied" : site.email}</strong>
            <span aria-hidden="true">⧉</span>
          </button>
        </li>
      </ul>
      <p className="uplink-ping">
        <span className="id-online">● uplink live</span>
        <span>{ping === null ? "-- ms" : `${ping} ms`}</span>
      </p>
      <div
        className="avail-marquee"
        aria-label="Available for internships, freelance and collabs"
      >
        <div aria-hidden="true">
          {[0, 1].map((n) => (
            <span key={n}>
              AVAILABLE FOR: INTERNSHIPS · FREELANCE · COLLABS · AVAILABLE FOR:
              INTERNSHIPS · FREELANCE · COLLABS ·{" "}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const bios = [
  "SIGNAL UPLINK v1.0",
  "checking antenna ........ OK",
  "handshake ................ OK",
  "opening channel /contact . OK",
];

/** Boots the terminal window like a tiny OS the first time it scrolls into view. */
export function TerminalBoot() {
  const root = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState(0);
  const [state, setState] = useState<"idle" | "booting" | "done">("idle");

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (calm()) {
      setState("done");
      return;
    }
    let timer = 0;
    let started = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started) return;
        started = true;
        setState("booting");
        playSound("crt-on");
        const step = (n: number) => {
          setLines(n);
          if (n < bios.length)
            timer = window.setTimeout(() => step(n + 1), 260);
          else timer = window.setTimeout(() => setState("done"), 420);
        };
        step(1);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="term-boot" data-state={state} ref={root} aria-hidden="true">
      {bios.slice(0, lines).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {state === "booting" && <span className="git-caret">█</span>}
    </div>
  );
}
