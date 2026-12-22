import type { Metadata } from "next";
import { RobotGame } from "@/components/RobotGame";

export const metadata: Metadata = {
  title: "Drive my robot",
  description:
    "Take the wheel of a 3D combat robot and saw a syntax error to pieces, letter by letter.",
  alternates: { canonical: "/robot" },
};

export default function RobotPage() {
  return <RobotGame />;
}
