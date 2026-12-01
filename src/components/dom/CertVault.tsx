"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { certificates } from "@/content/certificates";
import { gsap } from "@/lib/gsap";
import { playCue, playSound } from "@/lib/audio";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where each card lands on the table. Deterministic jitter so it never re-rolls. */
function layout(width: number, height: number) {
  const compact = width < 760;
  const cols = compact ? 2 : 4;
  const rows = Math.ceil(certificates.length / cols);
  const cardWidth = compact ? width * 0.42 : Math.min(width * 0.2, 340);
  const cardHeight = cardWidth * 0.707;
  const gapX = (width - cols * cardWidth) / (cols + 1);
  const gapY = (height - 120 - rows * cardHeight) / (rows + 1);
  return certificates.map((_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? certificates.length - row * cols : cols;
    const col = i % cols;
    // Centre a short final row.
    const offset = ((cols - inRow) * (cardWidth + gapX)) / 2;
    return {
      width: cardWidth,
      x: gapX + col * (cardWidth + gapX) + offset,
      y: 70 + gapY + row * (cardHeight + gapY),
      rotate: ((i * 37) % 13) - 6,
      z: ((i * 11) % 5) * 12,
    };
  });
}

export function CertVault({ nav = false }: { nav?: boolean }) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: 0, y: 0 });
  const cards = useRef<Array<HTMLButtonElement | null>>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const places = useRef<ReturnType<typeof layout>>([]);

  const deal = useCallback((from?: { x: number; y: number }) => {
    const node = table.current;
    if (!node) return;
    places.current = layout(node.clientWidth, node.clientHeight);
    const quiet = calm();
    cards.current.forEach((card, i) => {
      const place = places.current[i];
      if (!card || !place) return;
      gsap.set(card, { width: place.width });
      if (quiet) {
        gsap.set(card, { x: place.x, y: place.y, rotation: 0, opacity: 1 });
        return;
      }
      const start = from ?? {
        x: node.clientWidth / 2,
        y: node.clientHeight / 2,
      };
      gsap.fromTo(
        card,
        {
          x: start.x - place.width / 2,
          y: start.y,
          scale: 0.15,
          rotation: -220 + i * 55,
          opacity: 0,
          z: -300,
        },
        {
          x: place.x,
          y: place.y,
          scale: 1,
          rotation: place.rotate,
          opacity: 1,
          z: place.z,
          duration: 0.95,
          delay: i * 0.075,
          ease: "back.out(1.5)",
        },
      );
    });
  }, []);

  function show(event: React.MouseEvent) {
    origin.current = { x: event.clientX, y: event.clientY };
    setOpen(true);
    playCue();
  }

  const close = useCallback(() => {
    const node = dialog.current;
    if (!node) return;
    setFocused(null);
    if (calm()) {
      setOpen(false);
      return;
    }
    gsap.to(cards.current.filter(Boolean), {
      x: window.innerWidth / 2 - 100,
      y: window.innerHeight,
      rotation: 180,
      scale: 0.1,
      opacity: 0,
      duration: 0.5,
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
    const start = {
      x: origin.current.x,
      y: origin.current.y - 60,
    };
    // Layout needs the dialog laid out first.
    const frame = requestAnimationFrame(() => deal(start));
    const cancel = (event: Event) => {
      event.preventDefault();
      close();
    };
    node.addEventListener("cancel", cancel);
    const parallax = (event: PointerEvent) => {
      if (calm() || !tableNode || event.pointerType !== "mouse") return;
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      gsap.to(tableNode, {
        rotationY: x * 9,
        rotationX: -y * 7,
        duration: 0.8,
        ease: "power2.out",
      });
    };
    window.addEventListener("pointermove", parallax);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener("cancel", cancel);
      window.removeEventListener("pointermove", parallax);
      gsap.killTweensOf(cardNodes.filter(Boolean));
      if (node.open) node.close();
      triggerNode?.focus({ preventScroll: true });
    };
  }, [open, deal, close]);

  function focusCard(index: number) {
    const card = cards.current[index];
    const node = table.current;
    if (!card || !node) return;
    playSound("key-tick");
    if (focused === index) {
      setFocused(null);
      const place = places.current[index];
      gsap.to(card, {
        x: place.x,
        y: place.y,
        scale: 1,
        rotation: place.rotate,
        z: place.z,
        duration: 0.6,
        ease: "power3.out",
      });
      return;
    }
    if (focused !== null) {
      const previous = places.current[focused];
      gsap.to(cards.current[focused], {
        x: previous.x,
        y: previous.y,
        scale: 1,
        rotation: previous.rotate,
        z: previous.z,
        duration: 0.5,
        ease: "power3.out",
      });
    }
    setFocused(index);
    const place = places.current[index];
    const scale = Math.min(
      (node.clientWidth * 0.78) / place.width,
      ((node.clientHeight - 180) * 0.9) / (place.width * 0.707),
    );
    gsap.to(card, {
      x: node.clientWidth / 2 - place.width / 2,
      y: node.clientHeight / 2 - (place.width * 0.707) / 2 - 20,
      scale,
      rotation: 0,
      z: 140,
      duration: 0.7,
      ease: "expo.out",
    });
  }

  const active = focused === null ? null : certificates[focused];
  return (
    <>
      <button
        type="button"
        className={nav ? "vault-nav" : "vault-trigger"}
        ref={trigger}
        onClick={show}
        aria-haspopup="dialog"
      >
        {nav ? (
          <>Vault</>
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
            <header className="vault-head">
              <h2>VAULT / {String(certificates.length).padStart(2, "0")}</h2>
              <button type="button" onClick={close}>
                [ CLOSE ESC ]
              </button>
            </header>
            <div className="vault-table" ref={table}>
              {certificates.map((cert, i) => (
                <button
                  type="button"
                  key={cert.slug}
                  className="vault-card"
                  data-dim={focused !== null && focused !== i}
                  ref={(node) => {
                    cards.current[i] = node;
                  }}
                  aria-label={`${cert.title}, ${cert.host}`}
                  onClick={() => focusCard(i)}
                  onPointerEnter={(event) => {
                    if (focused !== null || event.pointerType !== "mouse")
                      return;
                    gsap.to(event.currentTarget, {
                      scale: 1.14,
                      rotation: 0,
                      z: 90,
                      duration: 0.3,
                    });
                  }}
                  onPointerLeave={(event) => {
                    if (focused !== null || event.pointerType !== "mouse")
                      return;
                    const place = places.current[i];
                    gsap.to(event.currentTarget, {
                      scale: 1,
                      rotation: place?.rotate ?? 0,
                      z: place?.z ?? 0,
                      duration: 0.4,
                    });
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cert.image}
                    alt={`${cert.title} certificate`}
                    width={1500}
                    height={1060}
                    draggable={false}
                  />
                  <span className="vault-sheen" aria-hidden="true" />
                </button>
              ))}
            </div>
            <footer className="vault-caption" aria-live="polite">
              {active ? (
                <>
                  <strong>{active.title}</strong>
                  <span>
                    {active.host} · Team {active.team}
                  </span>
                  {active.note && <small>{active.note}</small>}
                </>
              ) : (
                <span>Click a certificate to inspect it.</span>
              )}
            </footer>
          </dialog>,
          document.body,
        )}
    </>
  );
}
