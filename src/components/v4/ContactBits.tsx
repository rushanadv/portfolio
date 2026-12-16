"use client";

import { useEffect, useState } from "react";
import { site } from "@/content/site";

export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="v4-pill v4-pill--solid"
      data-cursor="Copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(email);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          location.href = `mailto:${email}`;
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy email"}</span>
    </button>
  );
}

const format = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: site.timeZone,
});

export function LocalTime({ short = false }: { short?: boolean }) {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setTime(format.format(new Date()));
    update();
    const timer = window.setInterval(update, 15_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="v4-time">
      {short ? "" : "Local time "}
      <time suppressHydrationWarning>{time ?? "--:--"}</time> IST
    </span>
  );
}
