"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { certificates, type Certificate } from "@/content/certificates";
import { holdSmoothScroll } from "@/lib/lenis";
import { playTick } from "@/lib/v4/sound";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";

type CertKind = NonNullable<Certificate["kind"]>;

const KIND_LABELS: Record<CertKind, string> = {
  hackathon: "Hackathon",
  award: "Award",
  course: "Course",
  other: "Other",
};

export function CertificatesChapter() {
  const [selected, setSelected] = useState<number | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | CertKind>("all");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const releaseScroll = useRef<(() => void) | null>(null);

  const kinds = useMemo(() => {
    const present = new Set<CertKind>();
    for (const c of certificates) {
      if (c.kind) present.add(c.kind);
    }
    return [...present];
  }, []);

  const visible = useMemo(() => {
    if (kindFilter === "all") return certificates;
    return certificates.filter((c) => c.kind === kindFilter);
  }, [kindFilter]);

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

  const current = selected !== null ? (visible[selected] ?? null) : null;

  return (
    <section
      id="certificates"
      className="v4-section v4-certificates"
      data-section="certificates"
      aria-labelledby="certificates-title"
      tabIndex={-1}
    >
      <ChapterTransition id="certificates">
        <ChapterCard
          num="03"
          name="Certificates"
          emphasis="earned"
          chapterId="certificates"
          titleId="certificates-title"
          meta={`${String(certificates.length).padStart(2, "0")} verified`}
        />

        <div className="v4-formation-spread v4-formation-spread--certificates">
          <div
            className="v4-formation v4-formation--cards"
            data-dots="certificates"
            aria-hidden="true"
          >
            <span className="v4-formation-fallback">
              {String(certificates.length).padStart(2, "0")}
            </span>
          </div>
          <div className="v4-about-body" data-reveal>
            <h3 className="v4-spread-title">
              {certificates.length} events, buildathons and programs.
            </h3>
            <p>
              Every certificate from competitions, buildathons and student
              programs. Select any card to inspect the full record.
            </p>
            {kinds.length > 1 && (
              <div
                className="v4-certs-filters"
                role="group"
                aria-label="Filter certificates by type"
              >
                <button
                  type="button"
                  className="v4-chip"
                  aria-pressed={kindFilter === "all"}
                  onClick={() => {
                    setSelected(null);
                    setKindFilter("all");
                  }}
                >
                  All <sup>{certificates.length}</sup>
                </button>
                {kinds.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="v4-chip"
                    aria-pressed={kindFilter === k}
                    onClick={() => {
                      setSelected(null);
                      setKindFilter(k);
                    }}
                  >
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </ChapterTransition>

      <ul className="v4-certs-grid" data-reveal>
        {visible.map((cert, i) => (
          <li key={cert.slug}>
            <button
              type="button"
              className="v4-cert-card"
              data-cursor="Open"
              onPointerEnter={playTick}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setSelected(i);
                playTick();
              }}
            >
              <span className="v4-cert-thumb">
                <Image
                  src={cert.image}
                  alt={`${cert.title} — ${cert.host}`}
                  width={480}
                  height={340}
                />
              </span>
              <span className="v4-cert-meta">
                <strong>{cert.title}</strong>
                <small>
                  {cert.host}
                  {cert.date ? ` · ${cert.date}` : ""}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="v4-lightbox"
        aria-labelledby={current ? `cert-${current.slug}` : undefined}
        onClose={() => {
          releaseScroll.current?.();
          releaseScroll.current = null;
          setSelected(null);
          opener.current?.focus();
          opener.current = null;
        }}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        {current && selected !== null && (
          <div className="v4-lightbox-panel">
            <div className="v4-lightbox-bar">
              <span className="v4-label">
                {String(selected + 1).padStart(2, "0")} /{" "}
                {String(visible.length).padStart(2, "0")} — Team {current.team}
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
                alt={`${current.title} — ${current.host}`}
                width={1200}
                height={850}
              />
            </div>
            <div className="v4-lightbox-foot">
              <div>
                <h4 id={`cert-${current.slug}`}>{current.title}</h4>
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
                    setSelected(
                      (selected - 1 + visible.length) % visible.length,
                    )
                  }
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  className="v4-chip"
                  onClick={() => setSelected((selected + 1) % visible.length)}
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
