import type { Metadata } from "next";
import { AsciiDemo } from "@/components/ascii-demo/AsciiDemo";

export const metadata: Metadata = {
  title: "ASCII Renderer",
  robots: { index: false, follow: true },
  description: "An interactive WebGL ASCII and CRT post-processing demo.",
};

export default function AsciiPage() {
  return <AsciiDemo />;
}
