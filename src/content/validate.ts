import type { Certificate } from "./certificates";
import type { OpenSourceEntry } from "./openSource";
import type { RoboticsEntry } from "./robotics";

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(
    value,
  );
  if (!match || match[0] !== value) return false;
  if (!match[3]) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function validateEntries(
  chapter: string,
  entries: readonly {
    key: string;
    date?: string;
    images?: readonly string[];
  }[],
  keyLabel = "slug",
): string[] {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const { key, date, images } of entries) {
    const label = `${chapter} "${key}"`;
    if (seen.has(key)) problems.push(`${label} has a duplicate ${keyLabel}.`);
    seen.add(key);
    if (date !== undefined && !isCalendarDate(date)) {
      problems.push(
        `${label} has an invalid date "${date}". Use YYYY-MM or YYYY-MM-DD.`,
      );
    }
    for (const image of images ?? []) {
      if (!image.startsWith("/img/")) {
        problems.push(`${label} has an image path outside /img/: "${image}".`);
      }
    }
  }
  return problems;
}

export function validateContent(
  certificates: readonly Certificate[],
  robotics: readonly RoboticsEntry[],
  openSource: readonly OpenSourceEntry[],
): string[] {
  return [
    ...validateEntries(
      "Certificate",
      certificates.map(({ slug, date, image }) => ({
        key: slug,
        date,
        images: [image],
      })),
    ),
    ...validateEntries(
      "Robotics",
      robotics.map(({ slug, date, images }) => ({ key: slug, date, images })),
    ),
    ...validateEntries(
      "Open source",
      openSource.map(({ url, date }) => ({ key: url, date })),
      "URL",
    ),
  ];
}
