import type { Metadata } from "next";
import NewsletterSignup from "@/components/newsletter-signup";
import SignupFaces from "@/components/signup-faces";
import TulipField from "@/components/tulip-field";
import { buildPageMetadata } from "@/lib/seo";
import "@winkfold/avatars/styles/bauhaus.css";
import "@/app/avatar-base.css";
import "./newsletter.css";

// Shared by direct link only. Keep it out of the nav, sitemap, llms.txt and search results.
export const metadata: Metadata = buildPageMetadata({
  title: "Newsletter",
  description: "Get an email when a new Winkfold avatar pack or a big update is out.",
  path: "/newsletter",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
});

export default function NewsletterPage() {
  return (
    <main className="wf-newsletter-page">
      <NewsletterSignup source="Winkfold Newsletter Page" faces={<SignupFaces />} heading="h1" />
      <TulipField />
    </main>
  );
}
