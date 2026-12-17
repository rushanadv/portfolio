import { hackathonCount, site, type StackCategory } from "@/content/site";
import type { ContributionCalendar } from "@/lib/contributionData";
import { BuildsList } from "../BuildsList";
import { CapabilityBoard } from "../CapabilityBoard";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";
import { GitHubActivity } from "../GitHubActivity";
import { Line } from "../Reveal";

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
      id="track-record"
      className="v4-section v4-capabilities v4-track-record"
      data-section="track-record"
      aria-labelledby="track-record-title"
      tabIndex={-1}
    >
      <ChapterTransition id="track-record">
        <ChapterCard
          num="06"
          name="Track record"
          emphasis="proven"
          chapterId="track-record"
          titleId="track-record-title"
        />
      </ChapterTransition>

      <div className="v4-formation-spread v4-formation-spread--capabilities">
        <div
          className="v4-formation v4-formation--count"
          data-dots="hackathons"
          data-stage="capabilities"
          aria-hidden="true"
        >
          <span className="v4-formation-fallback">{hackathonCount}</span>
        </div>
        <div className="v4-capabilities-copy" data-reveal>
          <h3 className="v4-spread-title">
            <Line>
              What I work <em>with</em>
            </Line>
          </h3>
          <p className="v4-label">
            {hackathonCount}{" "}
            {hackathonCount === 1 ? "hackathon build" : "hackathon builds"}
          </p>
        </div>
      </div>

      <CapabilityBoard groups={groups} projects={projects} />
      <GitHubActivity calendar={calendar} />
      <BuildsList builds={builds} />
    </section>
  );
}
