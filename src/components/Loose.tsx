"use client";

import { useEffect } from "react";
import { loosen } from "@/lib/stage";

/** Keeps the characters scattered while this page is open. */
export function Loose() {
  useEffect(() => {
    const timer = setTimeout(() => loosen(true));
    return () => {
      clearTimeout(timer);
      loosen(false);
    };
  }, []);
  return null;
}
