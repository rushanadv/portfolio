"use client";

import Link from "next/link";

export default function ErrorScreen({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="signal-lost">
      <p className="identity" aria-hidden="true">
        [ x_x ]
      </p>
      <h1>SIGNAL LOST</h1>
      <p>The feed dropped. Try tuning back in.</p>
      <div>
        <button type="button" className="read-link" onClick={reset}>
          Retry ↻
        </button>{" "}
        <Link className="read-link" href="/">
          Home ↑
        </Link>
      </div>
    </main>
  );
}
