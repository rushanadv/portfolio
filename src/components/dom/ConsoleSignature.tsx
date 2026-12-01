"use client";

import { useEffect } from "react";
import { site } from "@/content/site";

let printed = false;

/** A message for the people who open devtools. */
export function ConsoleSignature() {
  useEffect(() => {
    if (printed) return;
    printed = true;
    const art = [
      "   ███████╗██╗ ██████╗ ███╗   ██╗ █████╗ ██╗     ",
      "   ██╔════╝██║██╔════╝ ████╗  ██║██╔══██╗██║     ",
      "   ███████╗██║██║  ███╗██╔██╗ ██║███████║██║     ",
      "   ╚════██║██║██║   ██║██║╚██╗██║██╔══██║██║     ",
      "   ███████║██║╚██████╔╝██║ ╚████║██║  ██║███████╗",
      "   ╚══════╝╚═╝ ╚═════╝ ╚═╝  ╚═══╝╚═╝  ╚═╝╚══════╝",
    ].join("\n");
    console.log(
      `%c${art}`,
      "color:#6cf6ff;font-family:monospace;text-shadow:0 0 6px #1fa9c9",
    );
    console.log(
      `%cYou opened devtools. Respect.%c\nCurious how this was built? Say hi: ${site.email}\nTry the terminal at the bottom: type "help".`,
      "color:#ff2e88;font-weight:bold;font-size:13px",
      "color:#9ba6a8",
    );
  }, []);
  return null;
}
