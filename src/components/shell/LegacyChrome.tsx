"use client";

import { usePathname } from "next/navigation";
import { AudioExperience } from "./AudioExperience";
import { InterfacePolish } from "./InterfacePolish";
import { EyeFavicon } from "@/components/fx/EyeFavicon";

/** v4: the ASCII-era global chrome only runs outside the redesigned home page. */
export function LegacyChrome() {
  const path = usePathname();
  if (path === "/") return null;
  return (
    <>
      <AudioExperience />
      <InterfacePolish />
      <EyeFavicon />
    </>
  );
}
