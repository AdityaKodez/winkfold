"use client";

import { useEffect, useRef } from "react";
import { BauhausAvatar } from "@winkfold/avatars/bauhaus";
import LinkArrow from "@/components/link-arrow";

export default function SponsorThanks({ contactEmail }: { contactEmail: string }) {
  const footer = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = footer.current;
    if (!root) return;
    if (typeof IntersectionObserver === "undefined") {
      for (const child of root.children) child.removeAttribute("data-waiting");
      return;
    }

    // The note can enter before the faces on small screens. Reveal each just once.
    const threshold = 0.4;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.intersectionRatio < threshold) continue;
        entry.target.removeAttribute("data-waiting");
        observer.unobserve(entry.target);
      }
    }, { threshold });
    for (const child of root.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  return (
    <footer ref={footer} className="wf-sponsor-thanks">
      <p className="wf-docs-section-title" data-waiting="">
        <span>Seeing any of these faces</span>{" "}
        <span>
          in your app makes my day.&nbsp;
          <svg className="wf-sponsor-heart" aria-hidden="true" viewBox="0 0 26 24" fill="transparent" stroke="#f3576b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 21C-5 4 4-3 11 10C22-6 34 4 10 21Z" />
          </svg>
        </span>
        <a
          className="wf-docs-link wf-sponsor-action-label wf-sponsor-project-link"
          href={`mailto:${contactEmail}?subject=${encodeURIComponent("My project with Winkfold")}`}
        >
          Show me your project <LinkArrow className="wf-sponsor-project-arrow" />
          <svg className="wf-sponsor-plane" aria-hidden="true" viewBox="0 0 130 46" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 21C27 42 72 31 60 16C49 2 21 44 76 37Q95 33 105 19" stroke="currentColor" opacity=".47" strokeWidth="1.65" strokeDasharray="3 5" />
            <path d="M97 12 125 3 114 29 108 19 98 14Z" fill="#68b9ff" stroke="#1577d0" strokeWidth="1.6" />
            <path d="M108 19 125 3 104 16Z" fill="#176bc0" />
          </svg>
        </a>
      </p>
      <div className="wf-sponsor-peek" data-waiting="">
        <BauhausAvatar avatar="bauhaus/frill" colors={["#198ffc"]} size={400} interactive motion="hover" aria-label="Make Frill bounce" />
        <BauhausAvatar avatar="bauhaus/dawn" size={400} interactive motion="hover" aria-label="Make Dawn bounce" />
      </div>
    </footer>
  );
}
