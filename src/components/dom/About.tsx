import { site } from "@/content/site";
import { ClockTime } from "./ClockTime";
import { DecryptText } from "./DecryptText";

export function About() {
  return (
    <section
      id="about"
      tabIndex={-1}
      className="scroll-about"
      aria-labelledby="about-title"
    >
      <div data-scroll-pin className="panel section-panel about-panel">
        <div className="section-copy">
          <h2 id="about-title">About</h2>
          <DecryptText text={site.bio} phrases={site.bioHighlights} />
        </div>
        <aside className="about-system" aria-label="System info">
          <h3>
            <span aria-hidden="true">┌─</span> SYSTEM INFO
          </h3>
          <dl>
            <div>
              <dt>Location</dt>
              <dd>{site.location}</dd>
            </div>
            <div>
              <dt>Local time</dt>
              <dd>
                <ClockTime /> <span>{site.timeZone}</span>
              </dd>
            </div>
            <div>
              <dt>Currently</dt>
              <dd>Building {site.currentlyBuilding}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
