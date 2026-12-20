export interface OpenSourceEntry {
  /** Repository in owner/name form. */
  repo: string;
  url: string;
  title: string;
  kind: "pr" | "issue" | "package" | "maintainer" | "commit";
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  summary: string;
  merged?: boolean;
  hash?: string;
  files?: number;
  lines?: number;
  languages?: string[];
  areas?: string[];
  hubUrl?: string;
  corpusUrl?: string;
  projectHref?: string;
  badge?: string;
}

export const openSource: OpenSourceEntry[] = [
  {
    repo: "DakshSingh-GitHub/docs-drive",
    url: "https://github.com/DakshSingh-GitHub/docs-drive/commit/ae929ba097c14e26c8518b185551f36fe8935421",
    title: "Add new assets for DocsDrive World",
    kind: "commit",
    date: "2026-11-01",
    summary:
      'Selected for the XERJ Corpus Hub — "the open reference memory AI coding agents search before they write code."',
    hash: "ae929ba097",
    files: 21,
    lines: 1495,
    languages: ["TS", "JS"],
    areas: ["app/terminal", "lib/terminal", "public"],
    hubUrl: "https://hub.xerj.org/contributors/rushanadv",
    corpusUrl: "https://hub.xerj.org/corpus/dakshsingh-github--docs-drive",
    projectHref: "/work/docsdrive",
    badge: "XERJ Corpus Hub",
  },
];
