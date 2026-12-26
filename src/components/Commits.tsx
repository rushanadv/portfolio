import type { ContributionCalendar } from "@/lib/contributionData";
import { site } from "@/content/site";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

export function Commits({ calendar }: { calendar: ContributionCalendar }) {
  const { total, longestStreak, busiestDay } = calendar;
  return (
    <section
      id="commits"
      className="commits"
      data-scene="commits"
      data-ground="night"
      aria-labelledby="commits-title"
    >
      <div
        className="commits-stage"
        data-act="commits"
        suppressHydrationWarning
      >
        <h2 id="commits-title" className="commits-title">
          <span className="clip">
            <span className="commits-total" data-melt="commits">
              {total.toLocaleString("en")}
            </span>
          </span>
          <span className="commits-unit">
            contributions on GitHub in the last year
          </span>
        </h2>
        <div className="commits-notes">
          <p>
            Every bar is one day, oldest on the left. The yellow one is my
            busiest.
          </p>
          <p>
            Longest streak: {longestStreak} days.
            {busiestDay &&
              ` Busiest day: ${busiestDay.count} on ${date.format(new Date(busiestDay.date))}.`}
          </p>
          <a className="link" href={site.github}>
            See it on GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
