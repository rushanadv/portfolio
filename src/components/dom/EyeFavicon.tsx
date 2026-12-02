"use client";

import { useEffect, useState } from "react";
import { startEyeFavicon } from "@/lib/eyeFavicon";
import styles from "./eye-favicon.module.css";

export function EyeFavicon() {
  const [line, setLine] = useState("");
  useEffect(() => startEyeFavicon(setLine), []);
  return (
    <div className={styles.notice} aria-live="polite" aria-atomic="true">
      {line && <span>{line}</span>}
    </div>
  );
}
