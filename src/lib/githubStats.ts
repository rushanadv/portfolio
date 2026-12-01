import { site } from "@/content/site";

const api = "https://api.github.com";
const daily = 86400;

async function githubCount(
  path: string,
  field: string,
): Promise<number | null> {
  try {
    const response = await fetch(api + path, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate: daily },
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

export async function getGithubStats(profile = site.socials.github) {
  const url = URL.canParse(profile) ? new URL(profile) : null;
  const username =
    url &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    (url.hostname === "github.com" || url.hostname === "www.github.com")
      ? /^\/([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/?$/i.exec(url.pathname)?.[1]
      : undefined;
  if (!username) return { status: "Profile not configured", commits: null };

  const year = new Intl.DateTimeFormat("en", {
    year: "numeric",
    timeZone: site.timeZone,
  }).format(new Date());
  const query = new URLSearchParams({
    q: `author:${username} author-date:${year}-01-01..${year}-12-31 is:public`,
    per_page: "1",
  });

  const [repos, commits] = await Promise.all([
    githubCount(`/users/${username}`, "public_repos"),
    githubCount(`/search/commits?${query}`, "total_count"),
  ]);
  if (repos === null && commits === null)
    return { status: "Stats unavailable", commits: null };

  const repoStatus = repos === null ? "repos unavailable" : `${repos} repos`;
  const commitStatus =
    commits === null ? "commits unavailable" : `${commits} commits this year`;
  return { status: `${repoStatus}, ${commitStatus}`, commits };
}
