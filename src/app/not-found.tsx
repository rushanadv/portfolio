import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 · Not found",
};

export default function NotFound() {
  return (
    <div className="v4 v4-page">
      <main
        style={{
          minHeight: "100svh",
          padding: "clamp(96px, 14vh, 160px) var(--pad) var(--pad)",
          display: "grid",
          alignContent: "center",
          gap: "24px",
          maxWidth: "780px",
        }}
      >
        <p className="v4-label">404 / Page not found</p>
        <h1
          className="v4-display"
          style={{ fontSize: "clamp(48px, 8vw, 112px)" }}
        >
          Nothing at <em>this</em> address
        </h1>
        <p
          style={{
            margin: 0,
            color: "var(--dim)",
            maxWidth: "46ch",
            lineHeight: 1.55,
          }}
        >
          The page you asked for moved or doesn&apos;t exist. Head back to the
          index or browse all projects.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "8px",
          }}
        >
          <Link href="/" className="v4-pill v4-pill--solid">
            Back home
          </Link>
          <Link href="/projects" className="v4-pill">
            All projects
          </Link>
        </div>
      </main>
    </div>
  );
}
