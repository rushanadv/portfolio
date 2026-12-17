import type { ContributionCalendar } from "@/lib/contributionData";
import { GitHubTooltip } from "./GitHubTooltip";
import { Line } from "./Reveal";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DARK_ALPHAS = [0.09, 0.28, 0.5, 0.74, 1];
const ACCENT_ALPHAS = [0.18, 0.42, 0.68, 0.88, 1];

function formatTip(count: number, isoDate: string) {
  const [, m, d] = isoDate.split("-");
  const dayNum = Number(d);
  const monthName = MONTHS[Number(m) - 1] ?? "";
  const countLabel =
    count === 0
      ? "No contributions"
      : `${count} ${count === 1 ? "contribution" : "contributions"}`;
  return `${countLabel} · ${dayNum} ${monthName}`;
}

export function GitHubActivity({
  calendar,
}: {
  calendar: ContributionCalendar | null;
}) {
  if (!calendar || !calendar.days.length) return null;

  const days = calendar.days;
  const lastDate = new Date(`${days.at(-1)!.date}T00:00:00Z`);
  const lastDayOfWeek = lastDate.getUTCDay(); // 0 (Sun) .. 6 (Sat)
  // Align 52 columns so column 51 is the current week ending at lastDate.
  const totalSlots = 51 * 7 + (lastDayOfWeek + 1);
  const slice = days.slice(-totalSlots);
  const offset = totalSlots - slice.length;

  const step = 14;
  const width = 52 * step;
  const height = 7 * step;

  return (
    <div className="v4-gh" data-reveal>
      <div className="v4-gh-head">
        <div>
          <h3 className="v4-label">
            <Line>GitHub activity — last 52 weeks</Line>
          </h3>
        </div>
        <dl className="v4-gh-stats">
          <div>
            <dt className="v4-label">Total</dt>
            <dd>{calendar.total}</dd>
          </div>
          <div>
            <dt className="v4-label">Longest streak</dt>
            <dd>{calendar.longestStreak}d</dd>
          </div>
        </dl>
      </div>

      <GitHubTooltip>
        <p className="v4-sr" id="github-activity-keyboard">
          Use the arrow keys to browse days and weeks.
        </p>
        <svg
          className="v4-gh-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label={`GitHub contributions over the last 52 weeks: ${calendar.total} total, ${calendar.longestStreak} day longest streak`}
          aria-describedby="github-activity-keyboard"
        >
          {slice.map((day, i) => {
            const slot = i + offset;
            const col = Math.floor(slot / 7);
            const row = slot % 7;
            const currentWeek = col === 51;
            const level = Math.max(0, Math.min(4, day.level));
            const fill = currentWeek ? "#ff4f1f" : "currentColor";
            const opacity = currentWeek
              ? ACCENT_ALPHAS[level]
              : DARK_ALPHAS[level];
            const tip = formatTip(day.count, day.date);
            return (
              <circle
                key={day.date}
                cx={col * step + step / 2}
                cy={row * step + step / 2}
                r={4.2}
                fill={fill}
                fillOpacity={opacity}
                data-tip={tip}
                role="img"
                tabIndex={i === slice.length - 1 ? 0 : -1}
                aria-label={tip}
                className="v4-gh-dot"
              />
            );
          })}
        </svg>
      </GitHubTooltip>
    </div>
  );
}
