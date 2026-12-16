"use client";

import Link from "next/link";

export default function ErrorScreen({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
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
        <p className="v4-label">Error / Something broke</p>
        <h1
          className="v4-display"
          style={{ fontSize: "clamp(48px, 8vw, 112px)" }}
        >
          Unable to <em>render</em> this view
        </h1>
        <p
          style={{
            margin: 0,
            color: "var(--dim)",
            maxWidth: "46ch",
            lineHeight: 1.55,
          }}
        >
          An unexpected error interrupted this page. Try loading it again or
          return home.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "8px",
          }}
        >
          <button
            type="button"
            className="v4-pill v4-pill--solid"
            onClick={reset}
          >
            Try again
          </button>
          <Link href="/" className="v4-pill">
            Back home
          </Link>
        </div>
      </main>
    </div>
  );
}
