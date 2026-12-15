import type { Metadata } from "next";
import { WorkArchive } from "@/components/sections/work/WorkArchive";

export const metadata: Metadata = {
  title: "Work Archive",
  description: "The SIGNAL project archive and channel guide.",
  alternates: { canonical: "/work" },
  openGraph: {
    title: "SIGNAL / Work Archive",
    description: "Tune into the complete SIGNAL project archive.",
    url: "/work",
    images: ["/opengraph-image"],
  },
};

export default function WorkPage() {
  return <WorkArchive />;
}
