import { site } from "@/content/site";

const api = "https://api.github.com";
const hourly = 3600;

async function githubCount(
  path: string,
  field: string,
  revalidate = hourly,
): Promise<number | null> {
  try {
    const response = await fetch(api + path, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return null;
    const data: Record<string, unknown> | null = await response.json();
    const count = data?.[field];
    return typeof count === "number" &&
      Number.isSafeInteger(count) &&
      count >= 0 &&
      data?.incomplete_results !== true
      ? count
      : null;
  } catch {
    return null;
  }
}

async function contributionCount(
  username: string,
  year: string,
  today: string,
) {
  const from = `${year}-01-01`;
  const query = new URLSearchParams({ from, to: today });
  try {
    const response = await fetch(
      `https://github.com/users/${username}/contributions?${query}`,
      {
        next: { revalidate: hourly },
        signal: AbortSignal.timeout(4500),
      },
    );
    if (!response.ok) return null;
    const html = await response.text();
    const counts = new Map<string, number>();
    for (const [, id, amount] of html.matchAll(
      /<tool-tip\b[^>]*\bfor="(contribution-day-component-[^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /g,
    )) {
      counts.set(id, amount === "No" ? 0 : Number(amount.replaceAll(",", "")));
    }

    let total = 0;
    const dates = new Set<string>();
    for (const [, date, id] of html.matchAll(
      /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*\bid="(contribution-day-component-[^"]+)"/g,
    )) {
      if (date < from || date > today || dates.has(date)) continue;
      const count = counts.get(id);
      if (count === undefined || !Number.isSafeInteger(count)) return null;
      dates.add(date);
      total += count;
    }
    const days =
      Math.round((Date.parse(today) - Date.parse(from)) / 86400000) + 1;
    return dates.size === days ? total : null;
  } catch {
    return null;
  }
}

export async function getGithubStats(profile = site.socials.github) {
  const url = URL.canParse(profile) ? new URL(profile) : null;
  const username =
    url &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    (url.hostname === "github.com" || url.hostname === "www.github.com")
      ? /^\/([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/?$/i.exec(url.pathname)?.[1]
      : undefined;
  if (!username)
    return { status: "Profile not configured", contributions: null };

  // GitHub timestamps its contributions calendar in UTC.
  const today = new Date().toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  const [repos, contributions] = await Promise.all([
    githubCount(`/users/${username}`, "public_repos", 86400),
    contributionCount(username, year, today),
  ]);
  if (repos === null && contributions === null)
    return { status: "Stats unavailable", contributions: null };

  const repoStatus = repos === null ? "repos unavailable" : `${repos} repos`;
  const contributionStatus =
    contributions === null
      ? "contributions unavailable"
      : `${contributions} contributions this year`;
  return { status: `${repoStatus}, ${contributionStatus}`, contributions };
}
