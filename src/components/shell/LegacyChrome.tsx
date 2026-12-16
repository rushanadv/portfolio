"use client";

import { usePathname } from "next/navigation";
import { AudioExperience } from "./AudioExperience";
import { InterfacePolish } from "./InterfacePolish";
import { EyeFavicon } from "@/components/fx/EyeFavicon";
import { isV4Path } from "@/lib/v4/page";

/** v4: the ASCII-era global chrome only runs outside the redesigned pages. */
export function LegacyChrome() {
  const path = usePathname();
  if (isV4Path(path)) return null;
  return (
    <>
      <AudioExperience />
      <InterfacePolish />
      <EyeFavicon />
    </>
  );
}
