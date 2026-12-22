import type { Metadata } from "next";
import { WorkIndex } from "@/components/WorkIndex";

export const metadata: Metadata = {
  title: "All work",
  description:
    "Every project by Rushan Advani, from hackathon prototypes to NyayLink, a legal access startup.",
  alternates: { canonical: "/work" },
};

export default function WorkPage() {
  return <WorkIndex />;
}
