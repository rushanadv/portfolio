export const calendarColumns = 53;
export const calendarRows = 7;
export const contributionGlyphs = [" ", ".", ":", "+", "#", "@"] as const;
export const dayMilliseconds = 86_400_000;

export type ContributionDay = { date: string; count: number; level: number };

export type ContributionCalendar = {
  days: ContributionDay[];
  total: number;
  longestStreak: number;
  currentStreak: number;
  busiestDay: ContributionDay | null;
  busiestWeekday: number | null;
};

export function calendarIndex(date: string, first: string) {
  return (
    (Date.parse(date) - Date.parse(first)) / dayMilliseconds +
    new Date(first).getUTCDay()
  );
}

export function glyphLevel(
  day: ContributionDay,
  busiest: ContributionDay | null,
) {
  return day.date === busiest?.date ? 5 : day.level;
}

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
  today: string,
): ContributionCalendar | null {
  if (!days.length) return null;
  const weekdays = Array<number>(7).fill(0);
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
    weekdays[new Date(date).getUTCDay()] += day.count;
    if (day.count > (busiestDay?.count ?? 0)) busiestDay = day;
    streak = day.count > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }

  // Today may still be empty. Carry a streak ending yesterday until midnight UTC.
  const ending = days.at(-1)!;
  const age = (Date.parse(today) - Date.parse(ending.date)) / dayMilliseconds;
  let index = days.length - 1;
  if (age === 0 && ending.count === 0) index--;
  let currentStreak = 0;
  if (age >= 0 && age <= 1) {
    while ((days[index]?.count ?? 0) > 0) {
      currentStreak++;
      index--;
    }
  }
  const busiestWeekday = total ? weekdays.indexOf(Math.max(...weekdays)) : null;
  return {
    days,
    total,
    longestStreak,
    currentStreak,
    busiestDay,
    busiestWeekday,
  };
}
