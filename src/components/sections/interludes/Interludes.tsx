"use client";

import { useEffect, useRef } from "react";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { portraitTransition } from "@/lib/portraitTransition";
import { SectionLink } from "../../ui/SectionLink";

export function MotionMarquee() {
  const band = useRef<HTMLDivElement>(null);
  const line = "BUILD · BREAK · SHIP · REPEAT · ";
  useEffect(() => {
    const node = band.current;
    if (!node) return;
    let offset = 0;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(node);
    const tick = (_: number, delta: number) => {
      if (!visible || !portraitTransition.enabled) return;
      offset -= portraitTransition.velocity * Math.min(delta, 40) * 0.46;
      const width = node.querySelector("span")?.offsetWidth || 1;
      node.style.setProperty(
        "--marquee-x",
        `${(((offset % width) + width) % width) - width}px`,
      );
    };
    gsap.ticker.add(tick);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
    };
  }, []);
  return (
    <div
      className="motion-marquee"
      aria-hidden="true"
      ref={band}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty(
          "--mask-x",
          `${event.clientX - rect.left}px`,
        );
        event.currentTarget.style.setProperty(
          "--mask-y",
          `${event.clientY - rect.top}px`,
        );
      }}
    >
      {[false, true].map((fill) => (
        <div
          key={String(fill)}
          className={fill ? "marquee-fill" : "marquee-outline"}
        >
          {[0, 1, 2].map((i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

const coming = "COMING SOON";
const glyphs = "01▓▒░{}%#×";

export function ComingSoon({
  children,
  once = false,
}: {
  children?: React.ReactNode;
  once?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const node = root.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let visible = false;
    let played = false;
    registerScrollTrigger();
    const context = gsap.context(() => {
      const letters = Array.from(
        node.querySelectorAll<HTMLElement>(".soon-letter"),
      );
      const scramble = (duration: number, entering: boolean) => {
        if (!portraitTransition.enabled || motion.matches || document.hidden)
          return;
        const progress = { value: 0 };
        gsap.to(progress, {
          value: 1,
          duration,
          ease: "power2.out",
          onUpdate() {
            if (!portraitTransition.enabled || motion.matches) return;
            letters.forEach((letter, i) => {
              letter.textContent =
                i < progress.value * letters.length
                  ? coming.replace(" ", "")[i]
                  : glyphs[Math.floor(Math.random() * glyphs.length)];
            });
          },
          onComplete() {
            letters.forEach((letter, i) => {
              letter.textContent = coming.replace(" ", "")[i];
            });
          },
        });
        if (entering)
          gsap.from(letters, {
            yPercent: -120,
            opacity: 0,
            stagger: 0.047,
            duration: 0.55,
            ease: "back.out(1.35)",
          });
      };
      const observer = new IntersectionObserver(
        ([entry]) => {
          const entering = entry.isIntersecting && !visible;
          visible = entry.isIntersecting;
          if (
            entering &&
            (!once || !played) &&
            portraitTransition.enabled &&
            !motion.matches
          ) {
            played = true;
            context.add(() => scramble(1.05, true));
          }
        },
        { threshold: 0.35 },
      );
      observer.observe(node);
      function next() {
        timer = window.setTimeout(
          () => {
            if (visible) context.add(() => scramble(0.25, false));
            next();
          },
          gsap.utils.random(3800, 6600),
        );
      }
      next();
      return () => {
        observer.disconnect();
        clearTimeout(timer);
      };
    }, node);
    return () => context.revert();
  }, [once]);
  return (
    <div className="git-empty" ref={root}>
      {!children && (
        <p className="git-fatal">
          fatal: your current branch &apos;main&apos; does not have any commits
          yet
        </p>
      )}
      <h3>
        <span className="sr-only">{coming}</span>
        <span aria-hidden="true">
          {coming.split(" ").map((word, i) => (
            <span className="soon-word" key={word}>
              {i > 0 && " "}
              {[...word].map((char, j) => (
                <span className="soon-letter" key={j}>
                  {char}
                </span>
              ))}
            </span>
          ))}
        </span>
      </h3>
      {children ?? (
        <>
          <p className="git-head">
            HEAD → main{" "}
            <span className="git-caret" aria-hidden="true">
              █
            </span>
          </p>
          <p>&gt; awaiting first commit… open to internships &amp; freelance</p>
          <SectionLink className="read-link" section="contact">
            git checkout contact
          </SectionLink>
        </>
      )}
    </div>
  );
}
