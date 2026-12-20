"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { certificates } from "@/content/certificates";
import { gsap } from "@/lib/gsap";
import { playCue, playSound } from "@/lib/audio";
import { GlyphRain } from "../soon/SoonExtras";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const modes = ["TABLE", "RING", "SPIRAL", "WALL"] as const;
type Mode = (typeof modes)[number];
const count = certificates.length;

interface Place {
  x: number;
  y: number;
  z: number;
  ry: number;
  rot: number;
  scale: number;
}

/** Target transform of one card for a layout. `spin` is the rotation of ring and spiral layouts. */
function placeFor(
  mode: Mode,
  index: number,
  width: number,
  height: number,
  spin: number,
): Place & { width: number } {
  const compact = width < 760;
  if (mode === "RING" || mode === "SPIRAL") {
    const angle = (index / count) * Math.PI * 2 + spin;
    const radius = Math.min(width * (mode === "RING" ? 0.34 : 0.27), 440);
    const w = Math.min(width * (compact ? 0.46 : 0.2), 280, height * 0.44);
    const spread =
      mode === "SPIRAL" ? Math.min(48, (height * 0.47) / (count - 1)) : 0;
    return {
      width: w,
      x: (width - w) / 2 + Math.sin(angle) * radius,
      y: (height - w * 0.707) / 2 + (index - (count - 1) / 2) * spread,
      z: Math.cos(angle) * radius - radius * 0.45,
      ry: (angle * 180) / Math.PI,
      rot: 0,
      scale: 1,
    };
  }
  const cols = compact ? 2 : count > 8 ? 5 : 4;
  const rows = Math.ceil(count / cols);
  const gap = compact ? 14 : 22;
  const w = Math.min(
    (width - gap * (cols + 1)) / cols,
    (height - gap * (rows + 1)) / (rows * 0.707),
    280,
  );
  const h = w * 0.707;
  const gapX = (width - cols * w) / (cols + 1);
  const gapY = (height - rows * h) / (rows + 1);
  const row = Math.floor(index / cols);
  const inRow = row === rows - 1 ? count - row * cols : cols;
  const col = index % cols;
  const offset = ((cols - inRow) * (w + gapX)) / 2;
  const x = gapX + col * (w + gapX) + offset;
  const y = gapY + row * (h + gapY);
  if (mode === "WALL")
    return {
      width: w,
      x,
      y,
      z: 0,
      ry: ((x + w / 2) / width - 0.5) * -26,
      rot: 0,
      scale: 1,
    };
  return {
    width: w,
    x,
    y,
    z: ((index * 11) % 5) * 2,
    ry: 0,
    rot: ((index * 37) % 13) - 6,
    scale: 1,
  };
}

export function CertVault({
  nav = false,
  link = false,
  linkLabel,
}: {
  nav?: boolean;
  link?: boolean;
  linkLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("TABLE");
  const [door, setDoor] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const doorNode = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLSpanElement>(null);
  const origin = useRef({ x: 0, y: 0 });
  const cards = useRef<Array<HTMLButtonElement | null>>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const modeRef = useRef<Mode>("TABLE");
  const focusRef = useRef<number | null>(null);
  const spin = useRef({ value: 0, velocity: 0.22, live: false, moved: 0 });

  const size = () => ({
    w: table.current?.clientWidth ?? innerWidth,
    h: table.current?.clientHeight ?? innerHeight,
  });

  const apply = useCallback(
    (
      next: Mode,
      options: { duration?: number; stagger?: number; from?: boolean } = {},
    ) => {
      const { w, h } = size();
      const ticking = next === "RING" || next === "SPIRAL";
      spin.current.live = false;
      cards.current.forEach((card, i) => {
        if (!card) return;
        const place = placeFor(next, i, w, h, spin.current.value);
        gsap.set(card, { width: place.width });
        const target = {
          x: place.x,
          y: place.y,
          z: place.z,
          rotationY: place.ry,
          rotation: place.rot,
          scale: place.scale,
          opacity: 1,
        };
        if (calm()) {
          gsap.set(card, target);
          return;
        }
        const tween: gsap.TweenVars = {
          ...target,
          duration: options.duration ?? 1,
          delay: i * (options.stagger ?? 0.05),
          ease: options.from ? "back.out(1.4)" : "expo.inOut",
        };
        if (options.from)
          gsap.fromTo(
            card,
            {
              x: origin.current.x - place.width / 2,
              y: origin.current.y - (table.current?.offsetTop ?? 0),
              scale: 0.12,
              rotation: -240 + i * 60,
              rotationY: 0,
              opacity: 0,
              z: -400,
            },
            tween,
          );
        else gsap.to(card, tween);
      });
      const settle =
        (options.duration ?? 1) + count * (options.stagger ?? 0.05);
      gsap.delayedCall(calm() ? 0 : settle, () => {
        spin.current.live = ticking && !calm();
      });
    },
    [],
  );

  function show(event: React.MouseEvent) {
    origin.current = { x: event.clientX, y: event.clientY - 40 };
    setMode("TABLE");
    modeRef.current = "TABLE";
    setDoor(!calm());
    setOpen(true);
    playCue();
  }

  const changeMode = useCallback(
    (next: Mode) => {
      if (focusRef.current !== null) return;
      setMode(next);
      modeRef.current = next;
      playSound("key-tick");
      apply(next, { duration: 1.05, stagger: 0.045 });
    },
    [apply],
  );

  const close = useCallback(() => {
    const node = dialog.current;
    if (!node) return;
    spin.current.live = false;
    setFocused(null);
    focusRef.current = null;
    if (calm()) {
      setOpen(false);
      return;
    }
    gsap.to(cards.current.filter(Boolean), {
      x: innerWidth / 2 - 100,
      y: innerHeight * 1.1,
      z: -300,
      rotation: 200,
      rotationY: 0,
      scale: 0.1,
      opacity: 0,
      duration: 0.55,
      stagger: 0.04,
      ease: "power3.in",
      onComplete: () => setOpen(false),
    });
  }, []);

  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    node.showModal();
    node.focus();
    playSound("ui-click");
    const tableNode = table.current;
    const cardNodes = cards.current;
    const triggerNode = trigger.current;
    const spinState = spin.current;
    const timers: gsap.core.Tween[] = [];

    const begin = () => {
      setDoor(false);
      apply("TABLE", { duration: 1, stagger: 0.075, from: true });
    };
    if (calm()) begin();
    else {
      // Vault door: rings spin, the code decrypts, then the halves part and the cards blast out.
      const label = "ACCESS GRANTED";
      const state = { n: 0 };
      const door = gsap.timeline({ onComplete: begin });
      door
        .to(state, {
          n: label.length,
          duration: 0.7,
          delay: 0.25,
          ease: "none",
          onUpdate() {
            if (!code.current) return;
            const i = Math.floor(state.n);
            code.current.textContent =
              label.slice(0, i) + "▒░#%".repeat(4).slice(0, label.length - i);
          },
        })
        .call(() => playSound("dnp-cover"))
        .to(
          doorNode.current,
          { scale: 1.9, opacity: 0, duration: 0.7, ease: "expo.in" },
          "+=0.15",
        );
      timers.push(door as unknown as gsap.core.Tween);
    }

    const resize = () => {
      if (focusRef.current === null && !doorNode.current)
        apply(modeRef.current, { duration: 0.15, stagger: 0 });
    };
    window.addEventListener("resize", resize);

    const cancel = (event: Event) => {
      event.preventDefault();
      close();
    };
    node.addEventListener("cancel", cancel);

    const parallax = (event: PointerEvent) => {
      if (calm() || !tableNode || event.pointerType !== "mouse") return;
      const x = event.clientX / innerWidth - 0.5;
      const y = event.clientY / innerHeight - 0.5;
      gsap.to(tableNode, {
        rotationY: x * 9,
        rotationX: -y * 7,
        duration: 0.8,
        ease: "power2.out",
      });
    };
    window.addEventListener("pointermove", parallax);

    // Ring / spiral spin: auto-rotates, drag to throw it.
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = spin.current;
      if (!s.live || focusRef.current !== null) return;
      s.velocity += (0.22 - s.velocity) * Math.min(1, dt * 1.4);
      s.value += s.velocity * dt;
      const { w, h } = size();
      cardNodes.forEach((card, i) => {
        if (!card) return;
        const p = placeFor(modeRef.current, i, w, h, s.value);
        gsap.set(card, { x: p.x, y: p.y, z: p.z, rotationY: p.ry });
      });
    };
    gsap.ticker.add(tick);
    let dragging = false;
    let lastX = 0;
    const down = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      spin.current.moved = 0;
    };
    const move = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      spin.current.moved += Math.abs(dx);
      if (spin.current.live) {
        spin.current.value += dx * 0.006;
        spin.current.velocity = Math.max(-3, Math.min(3, dx * 0.12));
      }
    };
    const up = () => {
      dragging = false;
    };
    tableNode?.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    const keys = (event: KeyboardEvent) => {
      const index = Number(event.key) - 1;
      if (index >= 0 && index < modes.length) changeMode(modes[index]);
    };
    window.addEventListener("keydown", keys);

    return () => {
      window.removeEventListener("resize", resize);
      timers.forEach((t) => t.kill());
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", parallax);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", keys);
      tableNode?.removeEventListener("pointerdown", down);
      node.removeEventListener("cancel", cancel);
      gsap.killTweensOf(cardNodes.filter(Boolean));
      spinState.live = false;
      if (node.open) node.close();
      triggerNode?.focus({ preventScroll: true });
    };
  }, [open, apply, close, changeMode]);

  function focusCard(index: number) {
    if (spin.current.moved > 6) return;
    const card = cards.current[index];
    const node = table.current;
    if (!card || !node) return;
    playSound("key-tick");
    const { w, h } = size();
    const restore = (i: number) => {
      const p = placeFor(modeRef.current, i, w, h, spin.current.value);
      gsap.to(cards.current[i], {
        x: p.x,
        y: p.y,
        z: p.z,
        rotationY: p.ry,
        rotation: p.rot,
        scale: 1,
        duration: 0.6,
        ease: "power3.out",
        onComplete: () => {
          if (focusRef.current === null) {
            spin.current.live =
              modeRef.current === "RING" || modeRef.current === "SPIRAL";
          }
        },
      });
    };
    if (focusRef.current === index) {
      focusRef.current = null;
      setFocused(null);
      restore(index);
      return;
    }
    if (focusRef.current !== null) restore(focusRef.current);
    focusRef.current = index;
    setFocused(index);
    const place = placeFor(modeRef.current, index, w, h, spin.current.value);
    const scale = Math.min(
      (w * 0.78) / place.width,
      (h * 0.76) / (place.width * 0.707),
    );
    gsap.to(card, {
      x: w / 2 - place.width / 2,
      y: h / 2 - (place.width * 0.707) / 2,
      scale,
      rotation: 0,
      rotationY: 0,
      z: 160,
      duration: 0.75,
      ease: "expo.out",
    });
  }

  function holo(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse" || calm()) return;
    const face = event.currentTarget.firstElementChild as HTMLElement | null;
    if (!face) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    face.style.setProperty("--rx", `${((0.5 - y) * 22).toFixed(1)}deg`);
    face.style.setProperty("--ry", `${((x - 0.5) * 28).toFixed(1)}deg`);
    face.style.setProperty("--gx", `${(x * 100).toFixed(0)}%`);
    face.style.setProperty("--gy", `${(y * 100).toFixed(0)}%`);
  }

  const active = focused === null ? null : certificates[focused];
  return (
    <>
      <button
        type="button"
        className={nav ? "vault-nav" : link ? "vault-link" : "vault-trigger"}
        ref={trigger}
        onClick={show}
        aria-haspopup="dialog"
        aria-label={linkLabel ? `View certificates (${linkLabel})` : undefined}
      >
        {nav ? (
          <>Vault</>
        ) : linkLabel ? (
          linkLabel
        ) : link ? (
          <>
            view certificates <span aria-hidden="true">→</span>
          </>
        ) : (
          <>
            <span>[ OPEN VAULT ]</span>
            <small>{certificates.length} certificates</small>
          </>
        )}
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="vault"
            aria-label="Certificate vault"
            tabIndex={-1}
          >
            <GlyphRain />
            <header className="vault-head">
              <h2>VAULT / {String(certificates.length).padStart(2, "0")}</h2>
              <div className="vault-modes" role="group" aria-label="Layout">
                {modes.map((name, i) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={mode === name}
                    onClick={() => changeMode(name)}
                  >
                    {i + 1} {name}
                  </button>
                ))}
              </div>
              <button type="button" className="vault-close" onClick={close}>
                [ CLOSE ESC ]
              </button>
            </header>
            <div className="vault-table" ref={table}>
              {certificates.map((cert, i) => (
                <button
                  type="button"
                  key={cert.slug}
                  className="vault-card"
                  data-cursor="inspect"
                  data-dim={focused !== null && focused !== i}
                  ref={(node) => {
                    cards.current[i] = node;
                  }}
                  aria-label={`${cert.title}, ${cert.host}`}
                  onClick={() => focusCard(i)}
                  onPointerMove={holo}
                  onPointerLeave={(event) => {
                    const face = event.currentTarget
                      .firstElementChild as HTMLElement | null;
                    face?.style.setProperty("--rx", "0deg");
                    face?.style.setProperty("--ry", "0deg");
                  }}
                >
                  <span className="vault-face">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cert.image}
                      alt={`${cert.title} certificate`}
                      width={1500}
                      height={1060}
                      draggable={false}
                    />
                    <span className="vault-foil" aria-hidden="true" />
                    <span className="vault-sheen" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
            {door && (
              <div className="vault-door" ref={doorNode} aria-hidden="true">
                <svg viewBox="0 0 200 200">
                  {[88, 74, 60, 46].map((r, i) => (
                    <circle
                      key={r}
                      cx="100"
                      cy="100"
                      r={r}
                      className={`door-ring door-ring-${i}`}
                    />
                  ))}
                  {Array.from({ length: 12 }, (_, i) => (
                    <line
                      key={i}
                      x1="100"
                      y1="8"
                      x2="100"
                      y2="22"
                      transform={`rotate(${i * 30} 100 100)`}
                      className="door-tick"
                    />
                  ))}
                </svg>
                <span ref={code}>VAULT LOCKED</span>
              </div>
            )}
            <footer className="vault-caption" aria-live="polite">
              {active ? (
                <>
                  <strong>{active.title}</strong>
                  <span>
                    {active.host}
                    {active.team === "Solo"
                      ? " · Solo"
                      : active.team && ` · Team ${active.team}`}
                  </span>
                  {active.note && <small>{active.note}</small>}
                </>
              ) : (
                <span>
                  Click a certificate to inspect it · drag to spin · keys 1–4
                  change layout
                </span>
              )}
            </footer>
          </dialog>,
          document.body,
        )}
    </>
  );
}
