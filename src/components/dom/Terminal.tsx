import { site } from "@/content/site";

const socials = [
  ["GitHub", site.socials.github],
  ["LinkedIn", site.socials.linkedin],
  ["X", site.socials.x],
  ["Résumé", site.socials.resume],
].filter(([, href]) => href);

export function Terminal() {
  return (
    <section
      id="contact"
      tabIndex={-1}
      className="panel section-panel"
      aria-labelledby="contact-title"
    >
      <div className="section-copy">
        <h2 id="contact-title">Contact</h2>
        <a className="read-link contact-email" href={`mailto:${site.email}`}>
          <span aria-hidden="true">↗</span> {site.email}
        </a>
        {socials.length > 0 && (
          <ul className="socials">
            {socials.map(([name, href]) => (
              <li key={name}>
                <a href={href}>{name}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
