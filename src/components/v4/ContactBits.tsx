"use client";

import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { useMagnetic } from "./useMagnetic";

export function CopyEmail({
  email,
  hero = false,
}: {
  email: string;
  hero?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const ref = useMagnetic<HTMLButtonElement>();
  const [local, domain] = email.split("@");
  return (
    <button
      ref={hero ? undefined : ref}
      type="button"
      className={hero ? "v4-email-hero" : "v4-pill v4-pill--solid"}
      aria-label={hero ? `Copy email: ${email}` : undefined}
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
      <span data-magnetic-label aria-live="polite">
        {hero ? (
          <>
            {local}@<wbr />
            {domain}
            <span className="v4-sr">{copied ? " Copied" : ""}</span>
          </>
        ) : copied ? (
          "Copied"
        ) : (
          "Copy email"
        )}
      </span>
    </button>
  );
}

export function MagneticSocialPill({
  label,
  href,
}: {
  label: string;
  href: string;
}) {
  const ref = useMagnetic<HTMLAnchorElement>();
  return (
    <a
      ref={ref}
      className="v4-pill"
      href={href}
      target="_blank"
      rel="noreferrer"
      data-cursor="Open"
    >
      <span data-magnetic-label>
        {label} <span aria-hidden="true">↗</span>
      </span>
    </a>
  );
}

const format = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: site.timeZone,
});

export function LocalTime({
  short = false,
  dot = false,
}: {
  short?: boolean;
  dot?: boolean;
}) {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setTime(format.format(new Date()));
    update();
    const timer = window.setInterval(update, 15_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="v4-time">
      {dot && <span className="v4-live" aria-hidden="true" />}
      {short ? "" : "New Delhi · "}
      <time suppressHydrationWarning>{time ?? "--:--"}</time> IST
    </span>
  );
}
