import type { Metadata } from "next";
import IntentLink from "@/components/intent-link";
import LinkArrow from "@/components/link-arrow";
import MissingPageSearch from "@/components/missing-page-search";
import "./not-found.css";

export const metadata: Metadata = {
  title: "404 — Page not found",
};

export default function NotFound() {
  return (
    <main className="wf-missing">
      <MissingPageSearch />
      <h1><span>404 — </span>Page not found</h1>
      <p>We found a few faces, though.</p>
      <IntentLink className="wf-missing-home" href="/">
        <LinkArrow direction="left" /> Back home
      </IntentLink>
    </main>
  );
}
