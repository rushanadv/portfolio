import { hackathonCount, site, type StackCategory } from "@/content/site";
import type { ContributionCalendar } from "@/lib/contributionData";
import { CapabilityBoard } from "../CapabilityBoard";
import { GitHubActivity } from "../GitHubActivity";

const categoryNames: Record<StackCategory, string> = {
  frontend: "Frontend",
  "3d": "3D & graphics",
  backend: "Backend",
  tools: "Tools",
};

export function TrackRecordChapter({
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

  const projects = site.projects.map((project) => ({
    slug: project.slug,
    title: project.title,
    stack: project.stack,
  }));

  return (
    <section
      id="track-record"
      className="v4-section v4-capabilities v4-track-record"
      data-section="track-record"
      aria-labelledby="track-record-title"
      tabIndex={-1}
    >
      <div className="v4-record-scene">
        <div className="v4-record-number">
          <h1 id="track-record-title" className="v4-scene-title">
            Track record
          </h1>
          <div
            className="v4-formation v4-formation--count"
            data-dots="hackathons"
            aria-hidden="true"
          >
            <span className="v4-formation-fallback">{hackathonCount}</span>
          </div>
          <p>
            <span className="v4-sr">{hackathonCount} </span>
            {hackathonCount === 1 ? "Hackathon build" : "Hackathon builds"}
          </p>
        </div>
        <div className="v4-record-evidence">
          <CapabilityBoard groups={groups} projects={projects} />
          <GitHubActivity calendar={calendar} />
        </div>
      </div>
    </section>
  );
}
