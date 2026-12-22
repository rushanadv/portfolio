"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" tabIndex={-1} className="lost">
      <h1>Something broke on this page.</h1>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
