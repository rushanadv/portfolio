import type { Metadata } from "next";
import { RoboticsChapter } from "@/components/v4/chapters/RoboticsChapter";
import { robotics, roboticsStatus } from "@/content/robotics";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Robotics",
  description:
    roboticsStatus === "live" && robotics.length > 0
      ? `${robotics.length} robotics builds and embodied mechanisms by ${site.name}.`
      : `Robotics mechanisms and control loops by ${site.name} — coming soon.`,
  alternates: { canonical: "/robotics" },
  openGraph: {
    title: `Robotics · ${site.name}`,
    description: `Robotics work by ${site.name}.`,
    url: "/robotics",
  },
};

export default function RoboticsPage() {
  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <RoboticsChapter />
    </main>
  );
}
