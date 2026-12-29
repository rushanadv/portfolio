import type { Metadata } from "next";
import Link from "next/link";
import { Loose } from "@/components/Loose";
import { Roll } from "@/components/Roll";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="lost" data-pin="hero">
      <Loose />
      <h1>These letters do not spell a page.</h1>
      <Link className="button" href="/">
        <Roll>Back to the start</Roll>
      </Link>
    </main>
  );
}
