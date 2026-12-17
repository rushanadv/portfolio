export interface RoboticsEntry {
  slug: string;
  title: string;
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  summary: string;
  /** Public URLs under /img/robotics/. */
  images: string[];
  links?: { label: string; href: string }[];
}

export const roboticsStatus: "coming-soon" | "live" = "coming-soon";
export const robotics: RoboticsEntry[] = [];
