"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { certificates } from "@/content/certificates";
import { holdSmoothScroll } from "@/lib/lenis";
import { bindCertificateInput } from "@/lib/v4/pageScroll";
import { playTick } from "@/lib/v4/sound";

const indexLabel = (n: number) => String(n).padStart(2, "0");
const last = Math.max(0, certificates.length - 1);

export function CertificatesChapter() {
  const [index, setIndex] = useState(0);
  const [motion, setMotion] = useState(1);
  const currentIndex = useRef(0);
  const lastStep = useRef(0);
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const release = useRef<(() => void) | null>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const current = certificates[index];

  const step = useCallback((direction: number) => {
    const next = Math.max(0, Math.min(last, currentIndex.current + direction));
    if (next === currentIndex.current) return false;
    currentIndex.current = next;
    lastStep.current = performance.now();
    setMotion(direction);
    setIndex(next);
    playTick();
    return true;
  }, []);

  useEffect(() => {
    let amount = 0;
    let lastDelta = 0;
    return bindCertificateInput((delta, key) => {
      const now = performance.now();
      if (!key && now - lastStep.current < 225) return true;
      const direction = Math.sign(delta);
      if (
        direction > 0
          ? currentIndex.current === last
          : currentIndex.current === 0
      )
        return false;
      if (now - lastDelta > 150 || Math.sign(amount) !== direction) amount = 0;
      lastDelta = now;
      amount += delta;
      if (key || Math.abs(amount) >= 70) {
        step(direction);
        amount = 0;
      }
      return true;
    });
  }, [step]);

  useEffect(() => () => release.current?.(), []);

  return (
    <section
      id="certificates"
      className="v4-section v4-certificates"
      data-section="certificates"
      aria-labelledby="certificates-title"
      tabIndex={-1}
    >
      <div className="v4-vault-scene">
        <h1 id="certificates-title" className="v4-scene-title">
          Certificates
        </h1>
        <div
          className="v4-formation v4-vault-field"
          data-dots="certificates"
          aria-hidden="true"
        >
          <span className="v4-formation-fallback">
            {indexLabel(certificates.length)}
          </span>
        </div>
        {current && (
          <>
            <div
              className="v4-deck"
              data-direction={motion}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                suppressClick.current = false;
                pointer.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                };
              }}
              onPointerMove={(event) => {
                const start = pointer.current;
                if (
                  start?.id !== event.pointerId ||
                  event.currentTarget.hasPointerCapture(event.pointerId)
                )
                  return;
                const x = Math.abs(event.clientX - start.x);
                const y = Math.abs(event.clientY - start.y);
                if (x > 14 && x > y)
                  event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                const start = pointer.current;
                pointer.current = null;
                if (start?.id !== event.pointerId) return;
                const x = event.clientX - start.x;
                const y = event.clientY - start.y;
                if (Math.abs(x) < 42 || Math.abs(x) < Math.abs(y)) return;
                suppressClick.current = true;
                step(x < 0 ? 1 : -1);
              }}
              onPointerCancel={() => {
                pointer.current = null;
              }}
            >
              {[2, 1].map((offset) => {
                const entry = certificates[index + offset * motion];
                return entry ? (
                  <div
                    key={offset}
                    className="v4-deck-back"
                    data-depth={offset}
                    aria-hidden="true"
                  >
                    <Image
                      src={entry.image}
                      alt=""
                      fill
                      sizes="(max-width:700px) 76vw, 38vw"
                      draggable={false}
                    />
                  </div>
                ) : null;
              })}
              <button
                ref={opener}
                type="button"
                className="v4-deck-card"
                aria-label={`Open ${current.title}`}
                onClick={(event) => {
                  if (event.detail && suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  if (!dialog.current || dialog.current.open) return;
                  release.current = holdSmoothScroll();
                  dialog.current.showModal();
                }}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                    return;
                  event.preventDefault();
                  event.stopPropagation();
                  step(event.key === "ArrowRight" ? 1 : -1);
                }}
              >
                <Image
                  key={current.slug}
                  src={current.image}
                  alt={`${current.title} — ${current.host}`}
                  fill
                  sizes="(max-width:700px) 86vw, 45vw"
                  draggable={false}
                  priority={index === 0}
                />
              </button>
            </div>
            <div className="v4-deck-details">
              <p className="v4-deck-index v4-label" aria-live="polite">
                {indexLabel(index + 1)} / {indexLabel(certificates.length)}
              </p>
              <h2>{current.title}</h2>
              <p>
                {current.host}
                {current.date ? ` · ${current.date}` : ""}
              </p>
              <div className="v4-deck-controls">
                <button
                  type="button"
                  className="v4-pill"
                  onClick={() => step(-1)}
                  disabled={index === 0}
                  aria-label="Previous certificate"
                >
                  ←
                </button>
                <button
                  type="button"
                  className="v4-pill"
                  onClick={() => step(1)}
                  disabled={index === last}
                  aria-label="Next certificate"
                >
                  →
                </button>
              </div>
            </div>
            <dialog
              ref={dialog}
              className="v4-lightbox"
              aria-labelledby="v4-certificate-detail"
              onClose={() => {
                release.current?.();
                release.current = null;
                opener.current?.focus();
              }}
              onClick={(event) => {
                if (event.target === event.currentTarget)
                  event.currentTarget.close();
              }}
            >
              <div className="v4-lightbox-panel">
                <div className="v4-lightbox-bar">
                  <span className="v4-label">
                    {indexLabel(index + 1)} / {indexLabel(certificates.length)}{" "}
                    · {current.team}
                  </span>
                  <button
                    className="v4-lightbox-close"
                    type="button"
                    onClick={() => dialog.current?.close()}
                  >
                    Close ×
                  </button>
                </div>
                <div className="v4-lightbox-media">
                  <Image
                    src={current.image}
                    alt={`${current.title} — ${current.host}`}
                    width={1200}
                    height={850}
                  />
                </div>
                <div className="v4-lightbox-foot">
                  <div>
                    <h2 id="v4-certificate-detail">{current.title}</h2>
                    <p>
                      {current.host}
                      {current.date ? ` · ${current.date}` : ""}
                    </p>
                    {current.note && (
                      <p className="v4-lightbox-note">{current.note}</p>
                    )}
                  </div>
                  <div className="v4-lightbox-nav">
                    <button
                      type="button"
                      className="v4-pill"
                      disabled={index === 0}
                      onClick={() => step(-1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="v4-pill"
                      disabled={index === last}
                      onClick={() => step(1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </dialog>
          </>
        )}
      </div>
    </section>
  );
}
