import { site } from "@/content/site";

export function About() {
  return (
    <section
      id="about"
      tabIndex={-1}
      className="panel section-panel"
      aria-labelledby="about-title"
    >
      <div className="section-copy">
        <h2 id="about-title">About</h2>
        <p className="section-lead">{site.bio}</p>
        <p className="muted">{site.location}</p>
      </div>
    </section>
  );
}
