"use client";

import { useEffect, useRef, useState } from "react";
import { holdSmoothScroll } from "@/lib/lenis";
import { AboutIdCard } from "./AboutIdCard";
import { AboutTerminal } from "./AboutTerminal";
import styles from "./about.module.css";

/** The full dossier (terminal + details card), one click away instead of on screen. */
export function AboutDecode() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    const trigger = opener.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open) return;
    const release = holdSmoothScroll();
    const close = () => setOpen(false);
    node.addEventListener("close", close);
    return () => {
      node.removeEventListener("close", close);
      if (node.open) node.close();
      release();
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={opener}
        type="button"
        className={styles.decode}
        aria-haspopup="dialog"
        data-cursor="open"
        onClick={() => setOpen(true)}
      >
        decode full file <span aria-hidden="true">→</span>
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="about-file-title"
        data-lenis-prevent=""
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className={styles.dialogFrame}>
          <header className={styles.dialogHead}>
            <h3 id="about-file-title">about.md + dossier.txt</h3>
            <button
              type="button"
              className={styles.dialogClose}
              onClick={() => setOpen(false)}
            >
              close <span aria-hidden="true">[esc]</span>
            </button>
          </header>
          {open && (
            <div className={styles.dialogBody}>
              <AboutTerminal />
              <AboutIdCard />
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
