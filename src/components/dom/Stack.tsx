import { site } from "@/content/site";

export function Stack() {
  return (
    <section
      id="stack"
      tabIndex={-1}
      className="panel section-panel"
      aria-labelledby="stack-title"
    >
      <div className="section-copy">
        <h2 id="stack-title">Stack</h2>
        <dl className="data-list">
          {site.stack.map((item) => (
            <div key={item.name}>
              <dt>{item.name}</dt>
              <dd>
                {item.category} / {item.level}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
