export interface OpenSourceEntry {
  url: string;
  title: string;
  kind: "pr" | "issue" | "package" | "maintainer" | "commit";
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  summary: string;
  hash?: string;
  files?: number;
  lines?: number;
  hubUrl?: string;
}

export const openSource: OpenSourceEntry[] = [
  {
    url: "https://github.com/DakshSingh-GitHub/docs-drive/commit/ae929ba097c14e26c8518b185551f36fe8935421",
    title: "Add new assets for DocsDrive World",
    kind: "commit",
    date: "2026-11-01",
    summary:
      'Selected for the XERJ Corpus Hub — "the open reference memory AI coding agents search before they write code."',
    hash: "ae929ba097",
    files: 21,
    lines: 1495,
    hubUrl: "https://hub.xerj.org/contributors/rushanadv",
  },
];
