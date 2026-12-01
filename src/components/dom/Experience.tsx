import { site } from "@/content/site";

export function Experience() {
  return (
    <section
      id="experience"
      tabIndex={-1}
      className="panel section-panel"
      aria-labelledby="experience-title"
    >
      <div className="section-copy">
        <h2 id="experience-title">Experience</h2>
        <ol className="timeline">
          {site.experience.map((item) => (
            <li key={`${item.company}-${item.start}`}>
              <p className="muted">
                {item.start} – {item.end}
              </p>
              <h3>{item.role}</h3>
              <p>{item.company}</p>
              <ul>
                {item.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
