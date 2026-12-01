import Link from "next/link";

export const metadata = { title: "404 · Signal lost" };

export default function NotFound() {
  return (
    <main className="lost">
      <div className="lost-static" aria-hidden="true" />
      <p className="lost-code" aria-hidden="true">
        404
      </p>
      <h1>
        SIGNAL LOST<span aria-hidden="true">_</span>
      </h1>
      <p>
        This frequency carries nothing. The page you tuned to doesn&apos;t
        exist.
      </p>
      <Link href="/" className="lost-home">
        [ RETURN TO SIGNAL ]
      </Link>
    </main>
  );
}
