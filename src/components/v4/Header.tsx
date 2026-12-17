"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { site, socialLinks } from "@/content/site";
import { holdSmoothScroll, scrollToElement } from "@/lib/lenis";
import { setSoundEnabled } from "@/lib/v4/sound";
import {
  useV4,
  sectionLabels,
  v4Sections,
  type V4Section,
} from "@/lib/v4/store";
import { LocalTime } from "./ContactBits";
import { useMagnetic } from "./useMagnetic";
import { CommandPalette } from "./character/CommandPalette";
import { ScrambleLabel } from "./character/ScrambleLabel";

const nav: V4Section[] = [...v4Sections];

export function Header() {
  const live = useV4((state) => state.intro === "live");
  const section = useV4((state) => state.section);
  const sound = useV4((state) => state.sound);
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const soundRef = useMagnetic<HTMLButtonElement>(8, 60);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const releaseScroll = useRef<(() => void) | null>(null);

  const pathname = usePathname();
  const home = pathname === "/";
  const current: V4Section | null = home ? section : "projects";

  // Hide on scroll down past 80px, show on scroll up, at top, or when menu is open.
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (menuOpen || y <= 80) {
        setHidden(false);
      } else if (y - lastY > 6) {
        setHidden(true);
      } else if (lastY - y > 6) {
        setHidden(false);
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [menuOpen]);

  // Close mobile menu on route change.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Body scroll lock, Esc close, and focus trap while mobile menu is open.
  useEffect(() => {
    if (!menuOpen) return;
    releaseScroll.current = holdSmoothScroll();
    document.documentElement.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !overlayRef.current) return;
      const focusable = [
        ...overlayRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.documentElement.style.overflow = "";
      releaseScroll.current?.();
      releaseScroll.current = null;
    };
  }, [menuOpen]);

  function handleMenuNav(id: V4Section) {
    setMenuOpen(false);
    if (home) {
      const target = document.getElementById(id);
      if (target) {
        requestAnimationFrame(() => {
          scrollToElement(target);
          target.focus({ preventScroll: true });
        });
      }
    }
  }

  return (
    <>
      <header
        className="v4-header"
        data-reel-header={home || undefined}
        data-hidden={hidden || undefined}
      >
        <a
          className="v4-wordmark"
          href={home ? "#me" : "/"}
          data-cursor={home ? "Top" : "Home"}
        >
          {site.name}
        </a>
        <nav aria-label="Sections">
          {nav.map((id) => (
            <a
              key={id}
              href={home ? `#${id}` : `/#${id}`}
              aria-current={
                current === id ? (home ? "location" : "page") : undefined
              }
            >
              <ScrambleLabel>{sectionLabels[id]}</ScrambleLabel>
            </a>
          ))}
        </nav>
        <div className="v4-header-end">
          <LocalTime short />
          <CommandPalette available={!home || live} />
          {!home && (
            <button
              ref={soundRef}
              type="button"
              className="v4-sound"
              aria-pressed={sound}
              aria-label={sound ? "Sound on" : "Sound off"}
              data-cursor={sound ? "Mute" : "Sound"}
              onClick={() => {
                setSoundEnabled(!sound);
                useV4.getState().setSound(!sound);
              }}
            >
              <span className="v4-bars" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span data-magnetic-label>{sound ? "On" : "Off"}</span>
            </button>
          )}
          <button
            ref={menuBtnRef}
            type="button"
            className="v4-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="v4-mobile-menu"
            onClick={() => setMenuOpen(true)}
          >
            Menu
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          id="v4-mobile-menu"
          ref={overlayRef}
          className="v4-menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="v4-menu-top">
            <span className="v4-label">{site.name}</span>
            <button
              ref={closeBtnRef}
              type="button"
              className="v4-menu-close"
              onClick={() => {
                setMenuOpen(false);
                menuBtnRef.current?.focus();
              }}
            >
              Close ×
            </button>
          </div>

          <nav className="v4-menu-links" aria-label="Mobile sections">
            {nav.map((id, i) => (
              <a
                key={id}
                href={home ? `#${id}` : `/#${id}`}
                onClick={(e) => {
                  if (home) {
                    e.preventDefault();
                    handleMenuNav(id);
                  } else {
                    setMenuOpen(false);
                  }
                }}
              >
                <span className="v4-menu-num">0{i + 1}</span>
                <span className="v4-line">
                  <span
                    style={{ "--d": `${i * 0.08}s` } as React.CSSProperties}
                  >
                    <ScrambleLabel>{sectionLabels[id]}</ScrambleLabel>
                  </span>
                </span>
              </a>
            ))}
          </nav>

          <div className="v4-menu-foot">
            <LocalTime dot />
            <div className="v4-menu-socials">
              {socialLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label} ↗
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
