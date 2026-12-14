"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { ProjectOrigin } from "@/content/site";
import { playSound } from "@/lib/audio";
import { gsap } from "@/lib/gsap";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./originStamp.module.css";

type Placement = "monitor" | "cover" | "thumbnail";

const ink = {
  startup: "var(--alert)",
  personal: "var(--phosphor)",
  hackathon: themes.amber.phosphor,
  event: themes.acid.phosphor,
};

function stampAngle(label: string) {
  let seed = 0;
  for (const character of label) {
    seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  }
  return ((seed % 161) - 90) / 10;
}

export function OriginStamp({
  origin,
  placement,
  enabled = true,
  animate = true,
  monitor,
  onReveal,
}: {
  origin?: ProjectOrigin;
  placement: Placement;
  enabled?: boolean;
  animate?: boolean;
  monitor?: RefObject<HTMLDivElement | null>;
  onReveal?: (label: string) => void;
}) {
  const filterId = useId();
  const mark = useRef<HTMLDivElement>(null);
  const previous = useRef(origin);
  const landed = useRef<string | null>(null);
  const [outgoing, setOutgoing] = useState<ProjectOrigin>();
  const [inView, setInView] = useState(false);
  const noFlash = useSiteStore((state) => state.noFlash);
  const revealCallback = useRef(onReveal);
  const animateOnEntry = useRef(animate);

  useEffect(() => {
    revealCallback.current = onReveal;
    animateOnEntry.current = animate;
  }, [animate, onReveal]);

  useEffect(() => {
    const node = mark.current;
    if (!enabled || !node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setInView(true);
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = origin;
    if (
      old &&
      old.label !== origin?.label &&
      landed.current === old.label &&
      enabled
    ) {
      setOutgoing(old);
    } else {
      setOutgoing(undefined);
    }
    if (old?.label !== origin?.label) landed.current = null;
  }, [enabled, origin]);

  useEffect(() => {
    if (!outgoing) return;
    const timer = window.setTimeout(() => setOutgoing(undefined), 205);
    return () => window.clearTimeout(timer);
  }, [outgoing]);

  useLayoutEffect(() => {
    const node = mark.current;
    if (!origin || !node || !enabled || !inView) return;
    const angle = stampAngle(origin.label);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const context = gsap.context(() => {
      const markLanded = () => {
        landed.current = origin.label;
        revealCallback.current?.(origin.label);
      };
      if (landed.current === origin.label || !animateOnEntry.current) {
        gsap.set(node, {
          autoAlpha: 1,
          rotation: reduced.matches || noFlash ? 0 : angle,
        });
        markLanded();
        return;
      }
      if (reduced.matches || noFlash) {
        gsap.fromTo(
          node,
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            rotation: 0,
            duration: 0.3,
            ease: "power2.out",
            onComplete: markLanded,
          },
        );
        return;
      }
      // The existing monitor roll finishes at 580ms before the 250ms settle.
      const timeline = gsap.timeline({
        delay: placement === "monitor" ? 0.83 : 0.25,
      });
      timeline
        .fromTo(
          node,
          {
            autoAlpha: 0,
            scale: 1.6,
            rotation: angle - 5,
            filter: "blur(3px)",
          },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: angle,
            filter: "blur(0px)",
            duration: 0.24,
            ease: "back.out(1.6)",
          },
        )
        .call(() => {
          markLanded();
          if (monitor?.current) playSound("stamp-thud");
        })
        .to(node, {
          scaleX: 1.05,
          scaleY: 0.91,
          duration: 0.04,
          ease: "power2.out",
        })
        .to(node, { scale: 1, duration: 0.04, ease: "power2.out" });
      if (monitor?.current) {
        timeline.fromTo(
          monitor.current,
          { translate: "0px 2px" },
          {
            translate: "0px 0px",
            clearProps: "translate",
            duration: 0.18,
            ease: "power3.out",
            immediateRender: false,
          },
          0.24,
        );
      }
      const ring = node.querySelector("[data-origin-ring]");
      const underline = node.querySelector("[data-origin-underline]");
      const letters = node.querySelectorAll("[data-origin-letter]");
      if (ring)
        timeline.fromTo(
          ring,
          { rotate: -360 },
          { rotate: 0, duration: 0.6, ease: "power3.out" },
          0.24,
        );
      if (underline)
        timeline.fromTo(
          underline,
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 0.36, ease: "power2.out" },
          0.24,
        );
      if (letters.length)
        timeline.fromTo(
          letters,
          { opacity: 0.52 },
          { opacity: 1, duration: 0.16, stagger: 0.035, ease: "power2.out" },
          0.13,
        );
    });
    const finishCalmly = () => {
      if (!reduced.matches) return;
      context.revert();
      gsap.set(node, { autoAlpha: 1, rotation: 0 });
      landed.current = origin.label;
      revealCallback.current?.(origin.label);
    };
    reduced.addEventListener("change", finishCalmly);
    return () => {
      reduced.removeEventListener("change", finishCalmly);
      context.revert();
    };
  }, [enabled, inView, monitor, noFlash, origin, placement]);

  if (!origin && !outgoing) return null;
  return (
    <div
      className={styles[placement]}
      aria-hidden="true"
      data-origin-placement={placement}
    >
      <svg className={styles.defs} width="0" height="0">
        <defs>
          <filter id={filterId} x="-12%" y="-12%" width="124%" height="124%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".075"
              numOctaves="2"
              seed="11"
              result="grain"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="grain"
              scale="1.8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      {outgoing && (
        <div
          className={styles.tear}
          style={
            {
              "--stamp-angle": `${stampAngle(outgoing.label)}deg`,
            } as React.CSSProperties
          }
        >
          <Ink origin={outgoing} filterId={filterId} />
        </div>
      )}
      {origin && (
        <div
          key={origin.label}
          ref={mark}
          className={styles.mark}
          data-origin-mark={origin.kind}
        >
          <Ink origin={origin} filterId={filterId} />
        </div>
      )}
    </div>
  );
}

function Ink({
  origin,
  filterId,
}: {
  origin: ProjectOrigin;
  filterId: string;
}) {
  const ringId = useId();
  return (
    <div
      className={styles.imprint}
      data-kind={origin.kind}
      style={
        {
          "--stamp-ink": ink[origin.kind],
          "--stamp-filter": `url("#${filterId}")`,
        } as React.CSSProperties
      }
    >
      <div className={styles.ink} data-kind={origin.kind}>
        {origin.kind === "startup" && (
          <svg className={styles.ring} data-origin-ring viewBox="0 0 100 100">
            <defs>
              <path
                id={ringId}
                d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
              />
            </defs>
            <text>
              <textPath href={`#${ringId}`} startOffset="51%">
                EST. 2026
              </textPath>
            </text>
          </svg>
        )}
        {origin.kind === "hackathon" && (
          <svg className={styles.coffee} viewBox="0 0 100 100" fill="none">
            <path d="M17 75C-1 50 15 18 43 10c22-7 45 3 50 24 7 27-6 51-31 57-18 5-34-1-45-16Z" />
            <path d="M83 69c-4 10-12 16-24 19m-36-69c5-3 12-6 20-7" />
          </svg>
        )}
        <span className={styles.label}>
          {origin.kind === "event"
            ? Array.from(origin.label, (letter, index) => (
                <span key={index} data-origin-letter>
                  {letter}
                </span>
              ))
            : origin.label}
        </span>
        {origin.kind === "personal" && (
          <svg
            className={styles.underline}
            viewBox="0 0 133 12"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              data-origin-underline
              pathLength="1"
              strokeDasharray="1"
              d="M2 8q56-9 129-4M79 7q25-4 48-2"
            />
          </svg>
        )}
        {origin.detail && (
          <span className={styles.detail}>{origin.detail}</span>
        )}
      </div>
    </div>
  );
}
