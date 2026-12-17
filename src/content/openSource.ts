export interface OpenSourceEntry {
  /** Repository in owner/name form. */
  repo: string;
  url: string;
  title: string;
  kind: "pr" | "issue" | "package" | "maintainer";
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  summary: string;
  merged?: boolean;
}

export const openSourceStatus: "coming-soon" | "live" = "coming-soon";
export const openSource: OpenSourceEntry[] = [];
