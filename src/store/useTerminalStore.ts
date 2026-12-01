"use client";

import { create } from "zustand";
import type { ContactField } from "@/lib/contactFields";
import type { Section } from "@/store/useSiteStore";

type TerminalLink = { label: string } & (
  { section: Section } | { href: string; download?: boolean }
);
interface TerminalLine {
  id: number;
  text: string;
  tone?: "command" | "error" | "success";
  links?: TerminalLink[];
}
export type TerminalMode = "command" | ContactField | "password" | "sending";

let lineId = 0;

export const useTerminalStore = create<{
  lines: TerminalLine[];
  history: string[];
  mode: TerminalMode;
  draft: string;
  submissionId: string | null;
  contact: { name: string; email: string };
}>()(() => ({
  lines: [],
  history: [],
  mode: "command",
  draft: "",
  submissionId: null,
  contact: { name: "", email: "" },
}));

export function printTerminal(
  text: string,
  options: Omit<TerminalLine, "id" | "text"> = {},
) {
  useTerminalStore.setState(({ lines }) => ({
    lines: [...lines.slice(-79), { id: lineId++, text, ...options }],
  }));
}
