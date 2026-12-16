"use client";

import { usePathname } from "next/navigation";
import { isV4Path } from "@/lib/v4/page";
import { Header } from "./Header";
import { Cursor } from "./Cursor";
import { PageTransition } from "./PageTransition";

/** Header, cursor and page transition, shared by every v4 page and kept across navigation. */
export function V4Chrome() {
  const path = usePathname();
  if (!isV4Path(path)) return null;
  return (
    <div className="v4 v4-chrome">
      <Header />
      <Cursor />
      <PageTransition />
    </div>
  );
}
