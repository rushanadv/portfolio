import type { Metadata } from "next";
import { ContactChapter } from "@/components/v4/chapters/ContactChapter";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Contact",
  description: `Get in touch with ${site.name} (${site.email}).`,
  alternates: { canonical: "/contact" },
  openGraph: {
    title: `Contact · ${site.name}`,
    description: `Contact ${site.name}.`,
    url: "/contact",
  },
};

export default function ContactPage() {
  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <ContactChapter />
    </main>
  );
}
