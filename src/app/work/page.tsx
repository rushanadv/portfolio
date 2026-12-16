import type { Metadata } from "next";
import { site } from "@/content/site";
import { findProjectPreview } from "@/lib/findProjectPreview";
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
  const previews = Object.fromEntries(
    site.projects.flatMap((project) => {
      const preview = findProjectPreview(project);
      return preview ? [[project.slug, preview]] : [];
    }),
  );
  return <WorkArchive previews={previews} />;
}
