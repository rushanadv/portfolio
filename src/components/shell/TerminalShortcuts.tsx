"use client";

import { useEffect, useRef } from "react";
import { asciiAvatar } from "@/components/canvas/Avatar";
import { site } from "@/content/site";
import {
  resetTerminalEffects,
  toggleGodMode,
  winkAvatar,
} from "@/lib/terminalEffects";
import { useSiteStore } from "@/store/useSiteStore";
import { printTerminal, useTerminalStore } from "@/store/useTerminalStore";
import { TerminalWindow } from "../sections/contact/TerminalWindow";
import styles from "../sections/contact/terminal.module.css";

const konami = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];
const name = site.name
  .toLowerCase()
  .trim()
  .replace(/[^\p{L}\p{N} ]/gu, "");
let bannerPrinted = false;

const winkPortrait = asciiAvatar(true);

export function TerminalShortcuts() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!bannerPrinted) {
      bannerPrinted = true;
      console.log(
        "%c+----------------+\n|  S I G N A L   |\n+----------------+\n%c hey dev, you found the source. we should work together.",
        "color:#6cf6ff;font-family:monospace;font-weight:bold",
        "color:#edf3f2;background:#050607;font-family:monospace",
      );
    }

    let keys: string[] = [];
    let typed = "";
    let lastKey = 0;

    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        useSiteStore.getState().introState === "boot"
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      const editing = target?.closest(
        "input, textarea, select, [contenteditable]:not([contenteditable=false])",
      );
      const modal = dialog.current;
      const live = useSiteStore.getState().introState === "live";
      if (
        live &&
        event.key === "~" &&
        modal &&
        (!editing ||
          (editing.id.startsWith("terminal-") &&
            useTerminalStore.getState().mode === "command"))
      ) {
        event.preventDefault();
        if (modal.open) modal.close();
        else {
          modal.showModal();
          modal
            .querySelector<HTMLElement>(
              "textarea:not(:disabled), input:not(:disabled)",
            )
            ?.focus();
        }
        return;
      }
      if (editing) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const now = performance.now();
      if (now - lastKey > 2400) {
        keys = [];
        typed = "";
      }
      lastKey = now;
      keys = [...keys.slice(-(konami.length - 1)), key];
      if (
        live &&
        keys.length === konami.length &&
        keys.every((value, i) => value === konami[i])
      ) {
        event.preventDefault();
        keys = [];
        const enabled = toggleGodMode();
        printTerminal(enabled ? "God mode enabled." : "God mode disabled.", {
          tone: "success",
        });
      }

      if (!name || key.length !== 1) {
        typed = "";
        return;
      }
      typed = (typed + key).slice(-name.length);
      if (typed === name) {
        typed = "";
        winkAvatar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      resetTerminalEffects();
    };
  }, []);

  return (
    <>
      <dialog
        ref={dialog}
        className={styles.dropdown}
        aria-label="Signal drop-down terminal"
        data-lenis-prevent
      >
        <button
          className={styles.close}
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close drop-down terminal"
        >
          [ × ]
        </button>
        <TerminalWindow overlay onFollow={() => dialog.current?.close()} />
      </dialog>
      <pre className={styles.winkPortrait} aria-hidden="true">
        {winkPortrait}
      </pre>
      <div className={styles.rewindOverlay} aria-hidden="true" />
      <div className={styles.fireworks} aria-hidden="true">
        {["*", "+", "#", "%", "!", ":", ".", "/", "@", "&", "<", ">"].map(
          (glyph, i) => (
            <span
              key={glyph}
              style={
                {
                  "--angle": `${i * 30}deg`,
                  "--reach": `${20 + (i % 3) * 7}vmin`,
                } as React.CSSProperties
              }
            >
              {glyph}
            </span>
          ),
        )}
      </div>
    </>
  );
}
