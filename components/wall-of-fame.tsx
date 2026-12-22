import type { CSSProperties } from "react";
import Image from "next/image";
import LinkArrow from "@/components/link-arrow";
import { wallOfFame } from "@/lib/wall-of-fame";
import "./wall-of-fame.css";

const STEM_PATH = "M 19 45 C 10 38, 7 25, 11 11 C 12 7.5, 13.5 5, 15.5 3";
const LEAF_PATH = "M 0 0 C -1.9 -2.1 -1.7 -5.3 0 -7 C 1.7 -5.3 1.9 -2.1 0 0 Z";

const LEAVES: readonly { x: number; y: number; rot: number; scale: number; step: number }[] = [
  { x: 13.7, y: 37.9, rot: -78, scale: 0.92, step: 0 },
  { x: 14.3, y: 37.4, rot: 4, scale: 0.88, step: 0 },
  { x: 10.7, y: 32.0, rot: -66, scale: 0.98, step: 1 },
  { x: 11.3, y: 31.8, rot: 16, scale: 0.94, step: 1 },
  { x: 9.5, y: 25.8, rot: -56, scale: 0.98, step: 2 },
  { x: 10.0, y: 25.9, rot: 28, scale: 0.95, step: 2 },
  { x: 9.9, y: 19.5, rot: -46, scale: 0.94, step: 3 },
  { x: 10.3, y: 19.7, rot: 38, scale: 0.92, step: 3 },
  { x: 11.3, y: 13.5, rot: -36, scale: 0.86, step: 4 },
  { x: 11.6, y: 13.8, rot: 48, scale: 0.84, step: 4 },
  { x: 13.2, y: 8.2, rot: -26, scale: 0.78, step: 5 },
  { x: 13.5, y: 8.5, rot: 56, scale: 0.76, step: 5 },
  { x: 15.5, y: 3.4, rot: 26, scale: 0.75, step: 6 },
];

// Share the static JSX so React only serializes each illustration once in the RSC payload.
const fameArrow = <LinkArrow className="wf-fame-arrow" />;
const sprig = (
  <>
    <path
      className="wf-fame-stem"
      d={STEM_PATH}
      pathLength={1}
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    {LEAVES.map((leaf, idx) => (
      <g key={idx} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.scale})`}>
        <path
          className="wf-fame-leaf"
          style={{ "--i": leaf.step } as CSSProperties}
          d={LEAF_PATH}
          fill="currentColor"
        />
      </g>
    ))}
  </>
);

function LaurelSprig({ side }: { side: "left" | "right" }) {
  return (
    <svg
      className={`wf-fame-sprig wf-fame-sprig-${side}`}
      viewBox="0 0 24 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g transform={side === "right" ? "translate(24 0) scale(-1 1)" : undefined}>
        {sprig}
      </g>
    </svg>
  );
}

export default function WallOfFame() {
  return (
    <section className="wf-docs-section wf-fame-section" aria-labelledby="wall-of-fame">
      <h2 id="wall-of-fame" className="wf-docs-section-title wf-fame-title">
        <span className="wf-fame-title-wrap">
          <LaurelSprig side="left" />
          <span>Wall of Fame</span>
          <LaurelSprig side="right" />
        </span>
      </h2>
      <p className="wf-docs-lead">Kind words from builders on X.</p>

      <ul className="wf-fame-list">
        {wallOfFame.map((entry) => (
          <li key={entry.href}>
            <a
              href={entry.href}
              target="_blank"
              rel="noopener noreferrer"
              className="wf-fame-item"
              aria-label={`${entry.name} (@${entry.handle}) on X: ${entry.quote}`}
            >
              <Image src={entry.avatar} alt="" width={34} height={34} className="wf-fame-avatar" />
              <span className="wf-fame-body">
                <span className="wf-fame-head">
                  <span className="wf-fame-name">{entry.name}</span>
                  <span className="wf-fame-handle">@{entry.handle}</span>
                  {fameArrow}
                </span>
                <span className="wf-fame-quote">{entry.quote}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
