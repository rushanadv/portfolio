"use client";

import { scrollToSection } from "@/lib/lenis";
import type { Section } from "@/store/useSiteStore";

export function SectionLink({
  section,
  onFollow,
  onClick,
  ...props
}: Omit<React.ComponentPropsWithoutRef<"a">, "href"> & {
  section: Section;
  onFollow?: () => void;
}) {
  const href = `#${section}`;
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.defaultPrevented
        )
          return;
        event.preventDefault();
        if (location.hash !== href) history.pushState(null, "", href);
        scrollToSection(section);
        onFollow?.();
      }}
    />
  );
}
