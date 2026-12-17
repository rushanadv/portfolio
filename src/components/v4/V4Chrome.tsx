"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isV4Path } from "@/lib/v4/page";
import { playClick } from "@/lib/v4/sound";
import { useV4 } from "@/lib/v4/store";
import { ConsoleSignature } from "./character/ConsoleSignature";
import { EyeFavicon } from "./character/EyeFavicon";
import { HoverScramble } from "./character/HoverScramble";
import { Cursor } from "./Cursor";
import { Header } from "./Header";
import { ReelChrome } from "./ReelChrome";
import { PageTransition } from "./PageTransition";

/** Header, cursor and page transition, shared by every v4 page and kept across navigation. */
export function V4Chrome() {
  const path = usePathname();
  const active = isV4Path(path);
  const live = useV4((state) => state.intro === "live");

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
      {path === "/" && live && <ReelChrome />}
      <Cursor />
      <PageTransition />
      {(path !== "/" || live) && (
        <>
          <HoverScramble />
          <EyeFavicon />
          <ConsoleSignature />
        </>
      )}
    </div>
  );
}
