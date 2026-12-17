"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { certificates } from "@/content/certificates";
import { hackathonCount } from "@/content/site";
import { dots } from "@/lib/dots/api";
import { dotsRuntime } from "@/lib/dots/config";
import { registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { playBlip, playWhoosh } from "@/lib/v4/sound";
import { useV4, v4Signal, type V4Section } from "@/lib/v4/store";

const TX_NUMERIC_ID: Record<V4Section, number> = {
  me: 1,
  projects: 2,
  certificates: 3,
  robotics: 4,
  opensource: 5,
  "track-record": 6,
  contact: 7,
};

const ROBOTICS_JOINTS = ["01 BASE", "02 SHOULDER", "03 ELBOW", "04 WRIST"];

export function ChapterTransition({
  id,
  children,
}: {
  id: V4Section;
  children: ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const countNumRef = useRef<HTMLSpanElement>(null);
  const [variant, setVariant] = useState<"a" | "b">("a");
  const [simple, setSimple] = useState(false);
  const intro = useV4((state) => state.intro);

  const numericId = TX_NUMERIC_ID[id];
  const certCards = useMemo(() => certificates.slice(0, 5), []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nextVariant =
      params.get("transition") === "b" &&
      (id === "projects" || id === "certificates")
        ? "b"
        : "a";
    setVariant(nextVariant);

    const isSimple = () =>
      window.innerWidth < 768 || dotsRuntime.tier === "low";
    setSimple(isSimple());
    const onResize = () => setSimple(isSimple());
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [id]);

  useEffect(() => {
    const track = trackRef.current;
    const sticky = stickyRef.current;
    if (!track || !sticky) return;

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const section = track.closest<HTMLElement>("[data-section]");

    if (intro !== "live" && !calm) {
      track.setAttribute("data-tx-phase", id === "me" ? "idle" : "settled");
      track.style.setProperty("--tx-p", id === "me" ? "0" : "1");
      track.style.setProperty("--tx-card", "1");
      if (section) delete section.dataset.txEndY;
      return;
    }

    if (calm) {
      track.setAttribute("data-tx-phase", "reduced");
      track.style.setProperty("--tx-p", "1");
      track.style.setProperty("--tx-card", "1");
      if (section) delete section.dataset.txEndY;

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              track.setAttribute("data-tx-visible", "1");
              observer.disconnect();
            }
          }
        },
        { threshold: 0.1 },
      );
      observer.observe(track);
      return () => observer.disconnect();
    }

    registerScrollTrigger();

    let soundedInPass = false;
    let lastBeat = 0;

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    const syncVars = (progress: number) => {
      const p = clamp01(progress);
      const isMe = id === "me";
      const cardP = isMe ? 1 : clamp01((p - 0.72) / 0.28);
      const env = Math.sin(p * Math.PI);
      const beatFrac = (p * hackathonCount) % 1;

      track.style.setProperty("--tx-p", p.toFixed(4));
      track.style.setProperty("--tx-card", cardP.toFixed(4));
      track.style.setProperty("--tx-env", env.toFixed(4));
      track.style.setProperty(
        "--tx-pin",
        clamp01((p - 0.55) / 0.45).toFixed(4),
      );
      track.style.setProperty(
        "--tx-pin-op",
        clamp01((p - 0.48) * 3.5).toFixed(4),
      );
      track.style.setProperty(
        "--tx-eq-op",
        (clamp01((1 - p) * 3.5) * Math.min(1, p * 5)).toFixed(4),
      );
      track.style.setProperty(
        "--tx-scan-op",
        (Math.min(1, p * 3) * clamp01((1 - p) * 4.5)).toFixed(4),
      );
      track.style.setProperty(
        "--tx-wall-fade",
        clamp01((1 - p) * 4.5).toFixed(4),
      );
      track.style.setProperty("--tx-beat-p", beatFrac.toFixed(4));
      track.style.setProperty(
        "--tx-beat-op",
        Math.sin(beatFrac * Math.PI).toFixed(4),
      );
      track.style.setProperty("--tx-bh-pull", clamp01(p / 0.48).toFixed(4));
      track.style.setProperty(
        "--tx-bh-rel",
        clamp01((p - 0.68) / 0.3).toFixed(4),
      );
      track.style.setProperty(
        "--tx-bh-flash",
        (
          Math.max(0, 1 - Math.abs(p - 0.78) * 7) * clamp01((p - 0.64) * 10)
        ).toFixed(4),
      );
      track.setAttribute(
        "data-tx-phase",
        p >= 0.99 ? "settled" : p <= 0.01 ? "idle" : "active",
      );

      if (id === "track-record" && countNumRef.current) {
        const beat = Math.min(
          hackathonCount,
          Math.max(1, Math.ceil(p * hackathonCount)),
        );
        countNumRef.current.textContent = String(beat).padStart(2, "0");
        track.style.setProperty("--tx-beat", String(beat));
        if (beat > lastBeat && p > 0.04 && p < 0.96) {
          lastBeat = beat;
          dots.pulse();
          playBlip();
        } else if (beat < lastBeat) {
          lastBeat = beat;
        }
      }
    };

    const getSpanScreens = () => {
      if (id === "me") return 0.38;
      return window.innerWidth < 768 ? 0.38 : 0.58;
    };

    const updateEndAnchor = (end: number) => {
      if (!section) return;
      if (id === "me") {
        delete section.dataset.txEndY;
      } else {
        const sectionTop = section.getBoundingClientRect().top + window.scrollY;
        section.dataset.txEndY = String(Math.round(Math.max(sectionTop, end)));
      }
    };

    const pushSignal = (progress: number) => {
      const simpleNow =
        window.innerWidth < 768 || dotsRuntime.tier === "low" ? 1 : 0;
      const active = progress > 0.002 && progress < 0.998;
      v4Signal.transition.id = active ? numericId : 0;
      v4Signal.transition.progress = active ? progress : 0;
      v4Signal.transition.variant = variant === "b" ? 1 : 0;
      v4Signal.transition.simple = simpleNow;
    };

    const st = ScrollTrigger.create({
      trigger: track,
      start: id === "me" ? "top top" : "top 68%",
      end: () => `+=${Math.round(window.innerHeight * getSpanScreens())}`,
      scrub: true,
      invalidateOnRefresh: true,
      onRefresh: (self) => {
        track.dataset.txStartY = String(Math.round(self.start));
        track.dataset.txEndY = String(Math.round(self.end));
        updateEndAnchor(self.end);
        syncVars(self.progress);
      },
      onEnter: () => {
        if (!soundedInPass) {
          soundedInPass = true;
          playWhoosh(true);
        }
      },
      onEnterBack: () => {
        if (!soundedInPass) {
          soundedInPass = true;
          playWhoosh(false);
        }
      },
      onUpdate: (self) => {
        pushSignal(self.progress);
        syncVars(self.progress);
      },
      onLeave: () => {
        soundedInPass = false;
        if (v4Signal.transition.id === numericId) {
          v4Signal.transition.id = 0;
          v4Signal.transition.progress = 0;
        }
        syncVars(1);
      },
      onLeaveBack: () => {
        soundedInPass = false;
        lastBeat = 0;
        if (v4Signal.transition.id === numericId) {
          v4Signal.transition.id = 0;
          v4Signal.transition.progress = 0;
        }
        syncVars(0);
      },
    });

    updateEndAnchor(st.end);
    syncVars(st.progress);

    return () => {
      st.kill();
      if (section) delete section.dataset.txEndY;
      delete track.dataset.txStartY;
      delete track.dataset.txEndY;
      if (v4Signal.transition.id === numericId) {
        v4Signal.transition.id = 0;
        v4Signal.transition.progress = 0;
      }
    };
  }, [id, intro, numericId, variant]);

  const streakCount = simple ? 8 : 16;

  return (
    <div
      ref={trackRef}
      className="v4-tx-track"
      data-transition={id}
      data-variant={variant}
      data-simple={simple ? "1" : "0"}
    >
      <div ref={stickyRef} className="v4-tx-sticky">
        <div className="v4-tx-overlay" aria-hidden="true">
          {id === "me" && (
            <div className="v4-tx-hourglass">
              <svg viewBox="0 0 200 320" className="v4-tx-hg-svg">
                <path d="M36 16H164L104 156V164L164 304H36L96 164V156Z" />
                <line x1="100" y1="24" x2="100" y2="296" />
              </svg>
            </div>
          )}

          {id === "projects" && (
            <div className="v4-tx-warp">
              <div className="v4-tx-streaks">
                {Array.from({ length: streakCount }, (_, i) => (
                  <span
                    key={i}
                    className="v4-tx-streak"
                    style={
                      {
                        "--a": `${(i / streakCount) * 360}deg`,
                        "--d": `${(i % 4) * 0.14}`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
              <div className="v4-tx-pinpoint" />
            </div>
          )}

          {id === "certificates" && (
            <div className="v4-tx-certs">
              <div className="v4-tx-equator" />
              <div className="v4-tx-card-wall">
                {certCards.map((cert, i) => (
                  <div
                    key={cert.slug}
                    className="v4-tx-flip-card"
                    style={
                      {
                        "--i": i,
                        "--offset": i - 2,
                        "--abs-off": Math.abs(i - 2),
                      } as React.CSSProperties
                    }
                  >
                    <div className="v4-tx-flip-inner">
                      <Image src={cert.image} alt="" fill sizes="180px" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {id === "robotics" && (
            <div className="v4-tx-scanner">
              <div className="v4-tx-wireframe" />
              <div className="v4-tx-laser" />
              <div className="v4-tx-joints">
                {ROBOTICS_JOINTS.map((label, i) => (
                  <span
                    key={label}
                    className="v4-label v4-tx-joint"
                    style={{ "--j": i } as React.CSSProperties}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {id === "opensource" && (
            <div className="v4-tx-oss">
              <div className="v4-tx-contrib-hud">
                {Array.from({ length: 12 * 5 }, (_, i) => {
                  const col = Math.floor(i / 5);
                  return (
                    <span
                      key={i}
                      className="v4-tx-cell"
                      style={{ "--col": col / 11 } as React.CSSProperties}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {id === "track-record" && (
            <div className="v4-tx-counter">
              <div className="v4-tx-ring v4-tx-ring--1" />
              <div className="v4-tx-ring v4-tx-ring--2" />
              <span ref={countNumRef} className="v4-tx-digit">
                01
              </span>
            </div>
          )}

          {id === "contact" && (
            <div className="v4-tx-blackhole">
              <div className="v4-tx-horizon" />
              <div className="v4-tx-horizon v4-tx-horizon--inner" />
              <div className="v4-tx-flash" />
            </div>
          )}
        </div>

        <div className="v4-tx-slot">{children}</div>
      </div>
    </div>
  );
}
