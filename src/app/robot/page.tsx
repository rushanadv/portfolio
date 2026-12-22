import type { Metadata } from "next";
import { RobotGame } from "@/components/RobotGame";

export const metadata: Metadata = {
  title: "Drive my robot",
  description:
    "Take the wheel of Rushan Advani’s 3D combat robot and fight Syntax Error, a rival that circles, charges and hits back.",
  alternates: { canonical: "/robot" },
};

export default function RobotPage() {
  return <RobotGame />;
}
