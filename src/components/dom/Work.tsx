import Link from "next/link";
import { site } from "@/content/site";
import { themes } from "@/lib/themes";

export function Work() {
  return (
    <section
      id="work"
      tabIndex={-1}
      className="panel section-panel"
      aria-labelledby="work-title"
    >
      <div className="section-copy">
        <h2 id="work-title">Work</h2>
        <ul className="work-list">
          {site.projects.map((project, index) => (
            <li key={project.slug}>
              <Link href={`/work/${project.slug}`} className="project-link">
                <span
                  className="project-index"
                  style={{ color: themes[project.accentTheme].phosphor }}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>
                  <strong>{project.title}</strong>
                  <small>{project.stack.join(" / ")}</small>
                </span>
                <span className="project-year">{project.year}</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
