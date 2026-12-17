import type { Metadata } from "next";
import { OpenSourceChapter } from "@/components/v4/chapters/OpenSourceChapter";
import { openSource, openSourceStatus } from "@/content/openSource";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Open source",
  description:
    openSourceStatus === "live" && openSource.length > 0
      ? `${openSource.length} open-source contributions and shared packages by ${site.name}.`
      : `Open-source contributions and shared packages by ${site.name} — coming soon.`,
  alternates: { canonical: "/open-source" },
  openGraph: {
    title: `Open source · ${site.name}`,
    description: `Open-source work by ${site.name}.`,
    url: "/open-source",
  },
};

export default function OpenSourcePage() {
  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <OpenSourceChapter />
    </main>
  );
}
