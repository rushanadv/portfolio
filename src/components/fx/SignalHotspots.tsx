"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { hotspots } from "@/content/hotspots";
import { scrambleGlyphs } from "@/lib/scrambleGlyphs";
import {
  projectSignalHotspot,
  signalObjectState,
  subscribeSignalObject,
} from "@/lib/signalObjectState";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./signalHotspots.module.css";

const getSection = () =>
  signalObjectState.interactive ? signalObjectState.section : null;
const noSection = () => null;
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

export function SignalHotspots() {
  const section = useSyncExternalStore(
    subscribeSignalObject,
    getSection,
    noSection,
  );
  const entries = section ? hotspots[section] : [];
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const hovered = useRef<string | null>(null);
  const focused = useRef<string | null>(null);
  useEffect(
    () => () => {
      hovered.current = focused.current = null;
      signalObjectState.hotspotHover = false;
    },
    [section],
  );

  function updateRotationHold() {
    signalObjectState.hotspotHover = Boolean(
      hovered.current || focused.current,
    );
  }
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const labels = useRef(new Map<string, HTMLSpanElement>());
  const started = useRef(new Map<string, number>());
  const typedTitle = useRef<HTMLSpanElement>(null);
  const typedBody = useRef<HTMLSpanElement>(null);
  const openAt = useRef(0);
  const scrollAt = useRef(0);
  const [open, setOpen] = useState<string | null>(null);
  const current = entries.find(({ id }) => id === open);

  const close = useCallback(
    (restore = true) => {
      signalObjectState.cardOpen = false;
      if (restore && open) {
        const trigger = buttons.current.get(open);
        if (trigger && trigger.tabIndex >= 0)
          trigger.focus({ preventScroll: true });
      }
      setOpen(null);
    },
    [open],
  );

  useEffect(() => {
    if (!current) {
      if (open) {
        const focused = document.activeElement;
        if (focused === document.body || dialog.current?.contains(focused)) {
          document
            .getElementById(section ?? useSiteStore.getState().activeSection)
            ?.focus({ preventScroll: true });
        }
        close(false);
      }
      return;
    }
    const node = dialog.current;
    signalObjectState.cardOpen = true;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    };
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (
        dialog.current?.contains(event.target) ||
        buttons.current.get(current.id)?.contains(event.target)
      )
        return;
      close();
    };
    const scroll = () => {
      if (Math.abs(window.scrollY - scrollAt.current) > 42) close();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      signalObjectState.cardOpen = false;
      node?.removeAttribute("data-placed");
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", scroll);
    };
  }, [close, current, open, section]);

  useEffect(() => {
    if (!section || !root.current) return;
    const items = hotspots[section];
    const projected = { x: 0, y: 0, facing: 0 };
    let frame = 0;
    let lastRevealed = -1;
    const cardNode = dialog.current;
    const cardSize = {
      width: cardNode?.offsetWidth ?? 0,
      height: cardNode?.offsetHeight ?? 0,
    };
    const resizeCard = cardNode
      ? new ResizeObserver(() => {
          cardSize.width = cardNode.offsetWidth;
          cardSize.height = cardNode.offsetHeight;
        })
      : null;
    if (cardNode) resizeCard?.observe(cardNode);
    function tick(now: number) {
      frame = 0;
      const { anchor, opacity, visible, interactive } = signalObjectState;
      if (!visible || !interactive || !anchor || document.hidden || !section)
        return;
      const left = Math.max(12, anchor.left + 13);
      const right = Math.min(window.innerWidth - 12, anchor.right - 13);
      const top = Math.max(72, anchor.top + 12);
      const bottom = Math.min(window.innerHeight - 64, anchor.bottom - 12);
      for (const entry of items) {
        const button = buttons.current.get(entry.id);
        if (!button) continue;
        const label = labels.current.get(entry.id);
        const valid = projectSignalHotspot(
          section,
          entry.shapePoint,
          projected,
        );
        const { x, y, facing } = projected;
        const inBounds =
          valid &&
          x >= left + 22 &&
          x <= right - 22 &&
          y >= top + 22 &&
          y <= bottom - 22;
        const alpha = inBounds
          ? opacity * clamp((facing - 0.025) / 0.34, 0, 1)
          : 0;
        const usable = alpha > 0.14;
        button.style.opacity = String(alpha);
        const tabIndex = usable ? 0 : -1;
        if (button.tabIndex !== tabIndex) {
          button.tabIndex = tabIndex;
          button.toggleAttribute("data-facing", usable);
          if (!usable && document.activeElement === button)
            document.getElementById(section)?.focus({ preventScroll: true });
          button.setAttribute("aria-hidden", String(!usable));
        }
        if (!valid) continue;
        button.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
        button.toggleAttribute("data-left", x + 130 > right);
        const startedAt = started.current.get(entry.id);
        if (label && startedAt !== undefined) {
          const elapsed = now - startedAt;
          if (elapsed >= 440) {
            label.textContent = entry.label;
            started.current.delete(entry.id);
          } else
            label.textContent = scrambleGlyphs(
              entry.label,
              Math.floor(elapsed / 24),
              elapsed / 440,
            );
        }
        if (current?.id !== entry.id || !dialog.current) continue;
        const card = dialog.current;
        const maxWidth = `${Math.floor(right - left)}px`;
        const maxHeight = `${Math.floor(bottom - top)}px`;
        if (
          card.style.maxWidth !== maxWidth ||
          card.style.maxHeight !== maxHeight
        ) {
          card.style.maxWidth = maxWidth;
          card.style.maxHeight = maxHeight;
          continue;
        }
        const cardWidth = cardSize.width;
        const cardHeight = cardSize.height;
        if (!cardWidth || !cardHeight) continue;
        const placeRight =
          x + 28 + cardWidth <= right ||
          (x - 28 - cardWidth < left && right - x > x - left);
        const cardX = clamp(
          placeRight ? x + 28 : x - 28 - cardWidth,
          left,
          right - cardWidth,
        );
        const cardY = clamp(y - cardHeight / 2, top, bottom - cardHeight);
        card.style.transform = `translate3d(${cardX}px,${cardY}px,0)`;
        if (!card.hasAttribute("data-placed")) {
          card.dataset.placed = "";
          card.focus({ preventScroll: true });
        }
        const progress = clamp((now - openAt.current) / 600, 0, 1);
        const length = current.title.length + current.body.length;
        const revealed = Math.floor(progress * length);
        if (revealed === lastRevealed) continue;
        lastRevealed = revealed;
        if (typedTitle.current)
          typedTitle.current.textContent = current.title.substring(0, revealed);
        if (typedBody.current)
          typedBody.current.textContent = current.body.substring(
            0,
            Math.max(0, revealed - current.title.length),
          );
      }
      frame = requestAnimationFrame(tick);
    }
    function resume() {
      if (document.hidden && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!document.hidden && !frame)
        frame = requestAnimationFrame(tick);
    }
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelAnimationFrame(frame);
      resizeCard?.disconnect();
      document.removeEventListener("visibilitychange", resume);
    };
  }, [section, current]);

  if (!section) return null;

  function energize(id: string, button: HTMLButtonElement) {
    if (
      button.tabIndex < 0 ||
      !matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    if (started.current.has(id)) return;
    started.current.set(id, performance.now());
    const rect = button.getBoundingClientRect();
    signalObjectState.pulse?.(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
  }

  return (
    <div ref={root} className={styles.layer} data-signal-hotspots={section}>
      {entries.map((entry) => (
        <button
          key={entry.id}
          id={`signal-hotspot-${entry.id}`}
          className={styles.hotspot}
          type="button"
          data-cursor="read"
          tabIndex={-1}
          aria-hidden="true"
          aria-label={entry.label}
          aria-expanded={open === entry.id}
          aria-controls={`signal-card-${entry.id}`}
          ref={(node) => {
            if (node) buttons.current.set(entry.id, node);
            else buttons.current.delete(entry.id);
          }}
          onPointerEnter={(event) => {
            if (event.pointerType === "touch") return;
            hovered.current = entry.id;
            updateRotationHold();
            energize(entry.id, event.currentTarget);
          }}
          onPointerLeave={() => {
            if (hovered.current === entry.id) hovered.current = null;
            updateRotationHold();
          }}
          onFocus={(event) => {
            focused.current = entry.id;
            updateRotationHold();
            if (event.currentTarget.matches(":focus-visible"))
              energize(entry.id, event.currentTarget);
          }}
          onBlur={() => {
            if (focused.current === entry.id) focused.current = null;
            updateRotationHold();
          }}
          onClick={() => {
            if (open === entry.id) {
              close();
              return;
            }
            openAt.current = performance.now();
            scrollAt.current = window.scrollY;
            setOpen(entry.id);
          }}
        >
          <span className={styles.mark} aria-hidden="true" />
          <span
            className={styles.label}
            aria-hidden="true"
            ref={(node) => {
              if (node) labels.current.set(entry.id, node);
              else labels.current.delete(entry.id);
            }}
          >
            {entry.label}
          </span>
        </button>
      ))}
      {entries.map((entry) => {
        const isOpen = current?.id === entry.id;
        return (
          <div
            key={entry.id}
            id={`signal-card-${entry.id}`}
            role="dialog"
            aria-modal="false"
            aria-labelledby={`signal-card-title-${entry.id}`}
            tabIndex={-1}
            className={styles.card}
            hidden={!isOpen}
            ref={isOpen ? dialog : undefined}
          >
            <button
              className={styles.close}
              type="button"
              aria-label="Close details"
              onClick={() => close()}
            >
              ×
            </button>
            <h3 id={`signal-card-title-${entry.id}`}>
              <span className="sr-only">{entry.title}</span>
              <span className={styles.type} aria-hidden="true">
                <span className={styles.reserve}>{entry.title}</span>
                {isOpen && <span ref={typedTitle} />}
              </span>
            </h3>
            <p>
              <span className="sr-only">{entry.body}</span>
              <span className={styles.type} aria-hidden="true">
                <span className={styles.reserve}>{entry.body}</span>
                {isOpen && <span ref={typedBody} />}
              </span>
            </p>
          </div>
        );
      })}
    </div>
  );
}
