export const dayMilliseconds = 86_400_000;

export type ContributionDay = { date: string; count: number; level: number };

export type ContributionCalendar = {
  days: ContributionDay[];
  total: number;
  longestStreak: number;
  busiestDay: ContributionDay | null;
};

export function parseContributionCalendar(html: string) {
  const counts = new Map<string, number>();
  for (const [, id, amount] of html.matchAll(
    /<tool-tip\b[^>]*\bfor="(contribution-day-component-[^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /g,
  )) {
    counts.set(id, amount === "No" ? 0 : Number(amount.replaceAll(",", "")));
  }

  const days: ContributionDay[] = [];
  const dates = new Set<string>();
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const id = /\bid="(contribution-day-component-[^"]+)"/.exec(tag)?.[1];
    const level = /\bdata-level="([0-4])"/.exec(tag)?.[1];
    const count = id ? counts.get(id) : undefined;
    if (
      !date ||
      level === undefined ||
      count === undefined ||
      !Number.isSafeInteger(count) ||
      dates.has(date)
    )
      return null;
    dates.add(date);
    days.push({ date, count, level: Number(level) });
  }
  return days.length ? days.sort((a, b) => a.date.localeCompare(b.date)) : null;
}

export function summarizeContributions(
  days: ContributionDay[],
): ContributionCalendar | null {
  if (!days.length) return null;
  let total = 0;
  let longestStreak = 0;
  let streak = 0;
  let busiestDay: ContributionDay | null = null;
  let previous = Date.parse(days[0].date) - dayMilliseconds;

  for (const day of days) {
    const date = Date.parse(day.date);
    if (date - previous !== dayMilliseconds) return null;
    previous = date;
    total += day.count;
    if (day.count > (busiestDay?.count ?? 0)) busiestDay = day;
    streak = day.count > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }

  return {
    days,
    total,
    longestStreak,
    busiestDay,
  };
}
