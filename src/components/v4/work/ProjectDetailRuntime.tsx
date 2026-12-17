"use client";

import { useLayoutEffect } from "react";
import { v4Signal } from "@/lib/v4/store";

/** Records the currently inspected project slug so returning to `/projects` restores its panel. */
export function StripSlugSync({ slug }: { slug: string }) {
  useLayoutEffect(() => {
    v4Signal.strip.lastSlug = slug;
    try {
      window.sessionStorage.setItem("v4-strip-slug", slug);
    } catch {
      // Ignore storage access restrictions.
    }
  }, [slug]);
  return null;
}
