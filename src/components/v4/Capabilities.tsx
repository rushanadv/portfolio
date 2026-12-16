import { site, type StackCategory } from "@/content/site";
import { Line } from "./Reveal";

const categoryNames: Record<StackCategory, string> = {
  frontend: "Frontend",
  "3d": "3D & graphics",
  backend: "Backend",
  tools: "Tools",
};

export function Capabilities() {
  const groups = (Object.keys(categoryNames) as StackCategory[])
    .map((category) => ({
      category,
      items: site.stack.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length);
  const builds = site.projects.filter(
    (project) => project.origin && project.origin.kind !== "personal",
  );

  return (
    <section
      id="capabilities"
      className="v4-section v4-capabilities"
      data-section="capabilities"
      data-tone="light"
      aria-labelledby="capabilities-title"
      tabIndex={-1}
    >
      <p className="v4-label v4-section-label" data-reveal>
        <Line>03 — Capabilities</Line>
      </p>
      <h2 id="capabilities-title" className="v4-display" data-reveal>
        <Line>What I</Line>
        <Line delay={0.08}>
          work <em>with</em>
        </Line>
      </h2>
      <div className="v4-stack" data-reveal>
        {groups.map((group, i) => (
          <div key={group.category} className="v4-stack-group">
            <h3>
              <Line delay={i * 0.05}>{categoryNames[group.category]}</Line>
            </h3>
            <ul>
              {group.items.map((item) => (
                <li key={item.name}>
                  <span>{item.name}</span>
                  <small>{item.level}</small>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="v4-builds" data-reveal>
        <h3 className="v4-label">
          <Line>Built under pressure — {builds.length} events & ventures</Line>
        </h3>
        <ul>
          {builds.map((project) => (
            <li key={project.slug}>
              <a href={`/work/${project.slug}`} data-cursor="View">
                <span>{project.origin!.label}</span>
                <strong>{project.title}</strong>
                <small>{project.origin!.detail}</small>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
