import "server-only";

import {
  dayMilliseconds,
  parseContributionCalendar,
  summarizeContributions,
  type ContributionDay,
} from "./contributionData";

export const contributionUsername = "rushanadv";
const daily = 86_400;

const levels: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

async function readGraphQL(token: string, from: string, today: string) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: `query Calendar($login: String!, $from: DateTime!, $to: DateTime!) {
        user(login: $login) {
          contributionsCollection(from: $from, to: $to) {
            contributionCalendar {
              weeks { contributionDays { date contributionCount contributionLevel } }
            }
          }
        }
      }`,
      variables: {
        login: contributionUsername,
        from: `${from}T00:00:00Z`,
        to: `${today}T23:59:59Z`,
      },
    }),
    signal: AbortSignal.timeout(5000),
    next: { revalidate: daily },
  });
  if (!response.ok) return null;
  const result = await response.json();
  const weeks =
    result.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (result.errors?.length || !Array.isArray(weeks)) return null;
  const days: ContributionDay[] = [];
  for (const week of weeks) {
    if (!Array.isArray(week?.contributionDays)) return null;
    for (const day of week.contributionDays) {
      const level = levels[day?.contributionLevel];
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day?.date) ||
        !Number.isSafeInteger(day?.contributionCount) ||
        day.contributionCount < 0 ||
        !Number.isInteger(level)
      )
        return null;
      days.push({ date: day.date, level, count: day.contributionCount });
    }
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

async function readPublicCalendar() {
  const response = await fetch(
    `https://github.com/users/${contributionUsername}/contributions`,
    { next: { revalidate: daily }, signal: AbortSignal.timeout(5000) },
  );
  return response.ok ? parseContributionCalendar(await response.text()) : null;
}

export async function getGithubContributions() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const from = new Date(Date.parse(today) - dayMilliseconds * 364)
    .toISOString()
    .slice(0, 10);
  try {
    const token = process.env.GITHUB_TOKEN;
    const days = token
      ? await readGraphQL(token, from, today)
      : await readPublicCalendar();
    if (!days) return null;
    const year = days.filter(({ date }) => date >= from && date <= today);
    const first = year[0]?.date;
    const last = year.at(-1)?.date;
    if (
      first !== from ||
      !last ||
      Date.parse(today) - Date.parse(last) > dayMilliseconds
    )
      return null;
    return summarizeContributions(year, today);
  } catch {
    return null;
  }
}
