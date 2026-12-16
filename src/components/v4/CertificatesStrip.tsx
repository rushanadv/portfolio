"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { certificates } from "@/content/certificates";
import { holdSmoothScroll } from "@/lib/lenis";
import { playTick } from "@/lib/v4/sound";
import { Line } from "./Reveal";

export function CertificatesStrip() {
  const [selected, setSelected] = useState<number | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const releaseScroll = useRef<(() => void) | null>(null);
  const drag = useRef({
    down: false,
    moved: false,
    startX: 0,
    scrollLeft: 0,
  });

  const close = useCallback(() => {
    dialog.current?.close();
  }, []);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (selected !== null) {
      if (!node.open) {
        releaseScroll.current = holdSmoothScroll();
        node.showModal();
      }
    } else if (node.open) {
      node.close();
    }
  }, [selected]);

  useEffect(() => {
    return () => {
      releaseScroll.current?.();
      releaseScroll.current = null;
    };
  }, []);

  const current = selected !== null ? certificates[selected] : null;

  return (
    <div className="v4-certs" data-reveal>
      <div className="v4-certs-head">
        <h3 className="v4-label">
          <Line>Recognition — {certificates.length} events</Line>
        </h3>
      </div>

      <ul
        ref={strip}
        className="v4-certs-strip"
        data-cursor="Drag"
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          const el = strip.current;
          if (!el) return;
          drag.current = {
            down: true,
            moved: false,
            startX: event.clientX,
            scrollLeft: el.scrollLeft,
          };
        }}
        onPointerMove={(event) => {
          const d = drag.current;
          const el = strip.current;
          if (!d.down || !el) return;
          const dx = event.clientX - d.startX;
          if (Math.abs(dx) > 6) d.moved = true;
          if (d.moved) el.scrollLeft = d.scrollLeft - dx;
        }}
        onPointerUp={() => {
          drag.current.down = false;
        }}
        onPointerCancel={() => {
          drag.current.down = false;
        }}
      >
        {certificates.map((cert, i) => (
          <li key={cert.slug}>
            <button
              type="button"
              className="v4-cert-card"
              data-cursor="Open"
              onPointerEnter={playTick}
              onClick={(event) => {
                if (drag.current.moved) {
                  drag.current.moved = false;
                  return;
                }
                opener.current = event.currentTarget;
                setSelected(i);
                playTick();
              }}
            >
              <span className="v4-cert-thumb">
                <Image
                  src={cert.image}
                  alt={`${cert.title} — ${cert.host}`}
                  width={360}
                  height={255}
                />
              </span>
              <span className="v4-cert-meta">
                <strong>{cert.title}</strong>
                <small>{cert.host}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="v4-lightbox"
        aria-labelledby="v4-cert-title"
        onClose={() => {
          releaseScroll.current?.();
          releaseScroll.current = null;
          setSelected(null);
          opener.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        {current && (
          <div className="v4-lightbox-panel">
            <div className="v4-lightbox-bar">
              <span className="v4-label">
                {String((selected ?? 0) + 1).padStart(2, "0")} /{" "}
                {String(certificates.length).padStart(2, "0")} — {current.team}
              </span>
              <button
                type="button"
                className="v4-lightbox-close"
                onClick={close}
              >
                Close ×
              </button>
            </div>
            <div className="v4-lightbox-media">
              <Image
                src={current.image}
                alt={`${current.title} certificate from ${current.host}`}
                width={1200}
                height={850}
              />
            </div>
            <div className="v4-lightbox-foot">
              <div>
                <h4 id="v4-cert-title">{current.title}</h4>
                <p>{current.host}</p>
                {current.note && (
                  <p className="v4-lightbox-note">{current.note}</p>
                )}
              </div>
              <div className="v4-lightbox-nav">
                <button
                  type="button"
                  className="v4-chip"
                  onClick={() =>
                    setSelected((i) =>
                      i === null
                        ? 0
                        : (i - 1 + certificates.length) % certificates.length,
                    )
                  }
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  className="v4-chip"
                  onClick={() =>
                    setSelected((i) =>
                      i === null ? 0 : (i + 1) % certificates.length,
                    )
                  }
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
