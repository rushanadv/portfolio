"use client";

import { useSiteStore } from "@/store/useSiteStore";
import { avatarText } from "./Avatar";

export function SignalFallback() {
  const active = useSiteStore((state) => state.activeSection);
  return (
    <div className="scene-fallback" data-active={active} aria-hidden="true">
      <pre>{avatarText}</pre>
    </div>
  );
}
