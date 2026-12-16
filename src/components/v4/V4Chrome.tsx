"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isV4Path } from "@/lib/v4/page";
import { playClick } from "@/lib/v4/sound";
import { Cursor } from "./Cursor";
import { Header } from "./Header";
import { PageTransition } from "./PageTransition";

/** Header, cursor and page transition, shared by every v4 page and kept across navigation. */
export function V4Chrome() {
  const path = usePathname();
  const active = isV4Path(path);

  useEffect(() => {
    if (!active) return;
    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element | null)?.closest?.(
        "button, .v4-pill, .v4-chip, .v4-send",
      );
      if (target) playClick();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [active]);

  if (!active) return null;
  return (
    <div className="v4 v4-chrome">
      <Header />
      <Cursor />
      <PageTransition />
    </div>
  );
}
