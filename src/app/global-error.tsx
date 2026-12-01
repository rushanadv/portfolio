"use client";

export default function GlobalError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#050607",
          color: "#6cf6ff",
          fontFamily: "monospace",
          padding: "10vh 8vw",
        }}
      >
        <main>
          <p aria-hidden="true">[ x_x ]</p>
          <h1>SIGNAL LOST</h1>
          <p>The feed dropped. Try tuning back in.</p>
          <button type="button" onClick={reset}>
            Retry ↻
          </button>
        </main>
      </body>
    </html>
  );
}
