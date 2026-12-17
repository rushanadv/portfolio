import type { Metadata } from "next";
import { CertificatesChapter } from "@/components/v4/chapters/CertificatesChapter";
import { certificates } from "@/content/certificates";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Certificates",
  description: `${certificates.length} verified hackathon awards, buildathons, and student programs for ${site.name}.`,
  alternates: { canonical: "/certificates" },
  openGraph: {
    title: `Certificates · ${site.name}`,
    description: `${certificates.length} verified certificates and hackathon records.`,
    url: "/certificates",
  },
};

export default function CertificatesPage() {
  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <CertificatesChapter />
    </main>
  );
}
