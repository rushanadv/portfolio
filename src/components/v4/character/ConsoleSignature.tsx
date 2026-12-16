"use client";

import { useEffect } from "react";
import { site } from "@/content/site";

let printed = false;

export function ConsoleSignature() {
  useEffect(() => {
    if (printed) return;
    printed = true;
    console.info(
      "%c●  SIGNAL%c\n%s\n⌘K / Ctrl+K opens the command palette.\nTry window.dots.burst() on the homepage.",
      "color:#ff4f1f;font:600 22px system-ui",
      "color:#a9a7a3;font:13px monospace;line-height:1.6",
      site.name,
    );
  }, []);

  return null;
}
