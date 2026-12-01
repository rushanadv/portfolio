"use client";

import { useEffect } from "react";
import { startEyeFavicon } from "@/lib/eyeFavicon";

export function EyeFavicon() {
  useEffect(startEyeFavicon, []);
  return null;
}
