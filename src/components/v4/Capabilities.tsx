import { site, type StackCategory } from "@/content/site";
import type { ContributionCalendar } from "@/lib/contributionData";
import { BuildsList } from "./BuildsList";
import { CapabilityBoard } from "./CapabilityBoard";
import { CertificatesStrip } from "./CertificatesStrip";
import { GitHubActivity } from "./GitHubActivity";
import { Line } from "./Reveal";

const categoryNames: Record<StackCategory, string> = {
  frontend: "Frontend",
  "3d": "3D & graphics",
  backend: "Backend",
  tools: "Tools",
};

export function Capabilities({
  calendar,
}: {
  calendar: ContributionCalendar | null;
}) {
  const groups = (Object.keys(categoryNames) as StackCategory[])
    .map((category) => ({
      category,
      label: categoryNames[category],
      items: site.stack.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length);

  const builds = site.projects
    .filter((project) => project.origin && project.origin.kind !== "personal")
    .map((project) => ({
      slug: project.slug,
      title: project.title,
      originLabel: project.origin!.label,
      originDetail: project.origin!.detail ?? "",
      summary: project.summary,
      cover: project.coverImage ?? null,
    }));

  const projects = site.projects.map((project) => ({
    slug: project.slug,
    title: project.title,
    stack: project.stack,
  }));

  return (
    <section
      id="capabilities"
      className="v4-section v4-capabilities"
      data-section="capabilities"
      data-tone="light"
      aria-labelledby="capabilities-title"
      tabIndex={-1}
    >
      <div
        className="v4-capabilities-stage"
        data-dots="hackathons"
        data-stage="capabilities"
        aria-hidden="true"
      />
      <p className="v4-label v4-section-label" data-reveal>
        <Line>03 — Capabilities</Line>
      </p>
      <h2 id="capabilities-title" className="v4-display" data-reveal>
        <Line>What I</Line>
        <Line delay={0.08}>
          work <em>with</em>
        </Line>
      </h2>

      <CapabilityBoard groups={groups} projects={projects} />
      <GitHubActivity calendar={calendar} />
      <BuildsList builds={builds} />
      <CertificatesStrip />
    </section>
  );
}
