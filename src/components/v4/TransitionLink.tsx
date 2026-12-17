"use client";

import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { navigateWithTransition } from "./PageTransition";

type TransitionLinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> &
  LinkProps & {
    children: ReactNode;
  };

/** Route link that plays the coordinated dot-morph + type page transition. */
export function TransitionLink({
  href,
  onClick,
  target,
  ...props
}: TransitionLinkProps) {
  return (
    <Link
      href={href}
      target={target}
      data-transition-link=""
      onClick={(event) => {
        onClick?.(event);
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          (target && target !== "_self")
        ) {
          return;
        }
        const resolved =
          typeof href === "string" ? href : (href.pathname ?? "");
        if (!resolved.startsWith("/")) return;
        const url = new URL(resolved, window.location.href);
        if (url.pathname === window.location.pathname && url.hash) return;
        event.preventDefault();
        navigateWithTransition(url.pathname + url.search + url.hash);
      }}
      {...props}
    />
  );
}
