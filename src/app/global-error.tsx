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
          margin: 0,
          minHeight: "100svh",
          background: "#0b0b0c",
          color: "#ece9e2",
          fontFamily:
            'var(--font-sans-v4), "Helvetica Neue", Arial, sans-serif',
          display: "grid",
          alignContent: "center",
          padding: "10vh clamp(20px, 5vw, 64px)",
        }}
      >
        <main style={{ display: "grid", gap: "20px", maxWidth: "680px" }}>
          <p
            style={{
              margin: 0,
              font: "500 11px/1.3 ui-monospace, monospace",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "rgb(236 233 226 / 0.58)",
            }}
          >
            Error / Application fault
          </p>
          <h1
            style={{
              margin: 0,
              fontSize: "clamp(40px, 7vw, 84px)",
              fontWeight: 500,
              lineHeight: 0.92,
              letterSpacing: "-0.05em",
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              margin: 0,
              color: "rgb(236 233 226 / 0.65)",
              lineHeight: 1.55,
            }}
          >
            The page encountered a runtime error. Reloading usually clears it.
          </p>
          <div>
            <button
              type="button"
              onClick={reset}
              style={{
                cursor: "pointer",
                borderRadius: "999px",
                border: "1px solid #ece9e2",
                background: "#ece9e2",
                color: "#0b0b0c",
                padding: "12px 20px",
                font: "500 12px/1 ui-monospace, monospace",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
