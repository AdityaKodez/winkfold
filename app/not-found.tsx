import type { Metadata } from "next";
import IntentLink from "@/components/intent-link";
import MissingStar from "./missing-star";
import art from "./missing-star.webp";
import art720 from "./missing-star-720.webp";
import art924 from "./missing-star-924.webp";
import art1440 from "./missing-star-1440.webp";
import "./docs/intro.css";
import "./not-found.css";

export const metadata: Metadata = {
  title: "404 - Page not found",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

// The standalone 404 response omits the root layout's font preloads.
// Allow late fonts for this first paint, then restore the site's normal policy.
const loadMissingFonts = `(function () {
  if (!document.fonts) return;
  const fonts = Array.from(document.fonts).filter(font => font.display === "optional");
  fonts.forEach(font => { font.display = "swap"; });
  document.fonts.ready.then(() => {
    fonts.forEach(font => { font.display = "optional"; });
  });
})();`;

export default function NotFound() {
  return (
    <main className="wf-missing-page">
      <script dangerouslySetInnerHTML={{ __html: loadMissingFonts }} />
      <header className="wf-docs wf-docs-intro">
        <h1 className="wf-docs-title">404 - Page not found</h1>
        <p className="wf-docs-summary">We searched every corner of the sky. No sign of this page.</p>
        <p className="wf-docs-summary">
          <IntentLink className="wf-docs-ask wf-docs-ask-action" href="/">
            <span className="wf-docs-link">Go back home</span>
            <svg className="wf-missing-house" viewBox="0 0 32 32" aria-hidden="true">
              <path fill="#ffcf42" d="M5 14 16 5l11 9v12q0 3-3 3H8q-3 0-3-3Z" />
              <path fill="#ff8565" d="M22 11V5h4v10M2 14 13.7 3.8q2.3-2 4.6 0L30 14q1 1.1-.2 2.4l-.9.8q-1.2 1-2.4 0L16 8 5.5 17.2q-1.2 1-2.4 0l-.9-.8Q1 15.1 2 14Z" />
              <path fill="#fff7de" d="M12.5 29v-5a3.5 3.5 0 0 1 7 0v5Z" />
              <path d="M10 17v1.5m12-1.5v1.5" strokeWidth="2.5" />
            </svg>
          </IntentLink>
          {" or "}
          <IntentLink className="wf-docs-ask wf-docs-ask-action" href="/library">
            <span className="wf-docs-link">browse the library</span>
            <svg className="wf-missing-cards" viewBox="0 0 32 32" aria-hidden="true">
              <rect x="5" y="3" width="21" height="23" rx="5" fill="#b4a1ff" transform="rotate(-19 16 16)" />
              <rect x="7" y="5" width="21" height="23" rx="5" fill="#8ad9d0" transform="rotate(-5 16 16)" />
              <rect x="9" y="8" width="21" height="22" rx="6" fill="#ffcf42" />
              <path d="M14.5 16v2" strokeWidth="2.8" />
              <path d="m25 15-3 2 3 1.5M16 22q3 4 7-.5" fill="none" />
            </svg>
          </IntentLink>.
        </p>
      </header>
      <MissingStar width={art.width} height={art.height}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt=""
          src={art.src}
          srcSet={[art720, art924, art1440, art].map(({ src, width }) => `${src} ${width}w`).join(", ")}
          sizes="(max-height: 420px) 78svh, min(118vw, 720px, 90svh)"
          width={art.width}
          height={art.height}
        />
      </MissingStar>
    </main>
  );
}
