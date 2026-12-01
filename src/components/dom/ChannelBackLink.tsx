"use client";

import Link from "next/link";
import { switchChannel } from "./InterfacePolish";

export function ChannelBackLink() {
  return (
    <Link
      className="read-link case-back"
      href="/#work"
      onNavigate={switchChannel}
    >
      <span aria-hidden="true">↖</span> All work
    </Link>
  );
}
