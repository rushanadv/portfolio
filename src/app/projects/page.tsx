import type { Metadata } from "next";
import { ProjectsChapter } from "@/components/v4/chapters/ProjectsChapter";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Projects",
  description: `Selected work and shipped builds by ${site.name}.`,
  alternates: { canonical: "/projects" },
  openGraph: {
    title: `Projects · ${site.name}`,
    description: `Selected work and shipped builds by ${site.name}.`,
    url: "/projects",
  },
};

export default function ProjectsPage() {
  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <ProjectsChapter />
    </main>
  );
}
