"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";

export function ClockTime() {
  const display = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: site.timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const update = () => {
      const now = new Date();
      if (!display.current) return;
      display.current.textContent = format.format(now);
      display.current.dateTime = now.toISOString();
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <time ref={display}>--:--:--</time>;
}
