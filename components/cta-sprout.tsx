"use client";

import { useEffect, useState } from "react";

export default function CtaSprout({
  hovered = false,
  copiedAt = -Infinity,
  reducedMotion = false,
}: {
  hovered?: boolean;
  copiedAt?: number;
  reducedMotion?: boolean;
}) {
  const [blooming, setBlooming] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(copiedAt) || reducedMotion) return;
    const start = window.setTimeout(() => setBlooming(true), 0);
    const timer = window.setTimeout(() => setBlooming(false), 900);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timer);
    };
  }, [copiedAt, reducedMotion]);

  return (
    <span
      className="wf-cta-sprout"
      data-hovered={hovered ? "true" : undefined}
      data-blooming={blooming ? "true" : undefined}
      aria-hidden="true"
    >
      <svg className="wf-cta-sprout-svg" viewBox="0 0 60 64" width="60" height="64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g className="wf-sprout-sway">
          {/* Slender left leaf */}
          <g className="wf-sprout-leaf-left">
            <path className="wf-sprout-leaf-fill" d="M30.2 56 C26.4 55.2 20.4 52.6 17.2 47.2 C21.2 46.4 27.2 48.8 30.1 53.4 Z" />
            <path className="wf-sprout-ink" d="M30.2 56 C26.4 55.2 20.4 52.6 17.2 47.2 C21.2 46.4 27.2 48.8 30.1 53.4 Z" strokeWidth="0.85" strokeLinejoin="round" />
            <path className="wf-sprout-vein" d="M29.2 54.6 C25.8 52.8 22.6 51.1 19.6 48.6" strokeWidth="0.6" strokeLinecap="round" />
          </g>

          {/* Slender right leaf, a touch higher */}
          <g className="wf-sprout-leaf-right">
            <path className="wf-sprout-leaf-fill-alt" d="M30.6 52.4 C34.6 51.2 40.4 48.2 43.4 42.6 C39.2 42.2 33.6 44.8 30.6 49.6 Z" />
            <path className="wf-sprout-ink" d="M30.6 52.4 C34.6 51.2 40.4 48.2 43.4 42.6 C39.2 42.2 33.6 44.8 30.6 49.6 Z" strokeWidth="0.85" strokeLinejoin="round" />
            <path className="wf-sprout-vein" d="M31.4 51 C34.8 49.2 38 47.1 41 44.4" strokeWidth="0.6" strokeLinecap="round" />
          </g>

          {/* Graceful tapered stem, rooted on the top edge of the CTA */}
          <path
            className="wf-sprout-stem-fill"
            d="M28.9 64 C29.1 55 30.6 47.5 30.1 39.5 C29.8 34.6 29.3 30.4 30.2 26.2 L31.7 26.4 C31.1 30.6 31.4 34.8 31.5 39.5 C31.8 47.6 31.3 55.2 31.5 64 Z"
          />
          <path className="wf-sprout-ink" d="M29.1 64 C29.3 55 30.7 47.5 30.2 39.5 C29.9 34.6 29.4 30.4 30.3 26.4" strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />
          <path className="wf-sprout-ink" d="M31.4 64 C31.2 55.2 31.7 47.6 31.4 39.5 C31.3 34.8 31 30.6 31.6 26.4" strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />

          {/* Open, expressive bloom */}
          <g className="wf-sprout-bloom">
            {/* Sepals */}
            <path className="wf-sprout-leaf-fill" d="M30.8 27.2 C28.2 27.6 26.2 26.8 25.2 25.2 C27.4 25 29.4 25.6 30.8 26.6 Z" />
            <path className="wf-sprout-leaf-fill" d="M31 27.2 C33.6 27.6 35.6 26.6 36.6 25 C34.4 25 32.4 25.6 31 26.6 Z" />

            {/* Five open petals, slightly irregular */}
            <path className="wf-sprout-petal-outer" d="M30.9 20.2 C26.6 17.4 25.6 9.4 30.2 5.2 C34.8 3.6 36.6 11.4 32.4 19.8 Z" />
            <path className="wf-sprout-petal-outer" d="M32.4 20.6 C36.2 15.8 44.4 13.6 47.6 17.6 C49.4 22.4 41.4 25.4 33.2 22.8 Z" />
            <path className="wf-sprout-petal-outer" d="M29.4 20.8 C25.2 16.2 17.2 14.6 14.4 18.8 C12.8 23.4 21 25.8 28.8 23 Z" />
            <path className="wf-sprout-petal-outer" d="M32.2 22.8 C37.4 25.2 42.6 30.4 39.4 33.6 C35.8 35.8 31.8 30.2 31.2 24.2 Z" />
            <path className="wf-sprout-petal-outer" d="M29.6 22.8 C24.4 25.4 19.6 30.6 22.8 33.8 C26.2 36 30.2 30.4 30.6 24.2 Z" />

            {/* Delicate petal outlines */}
            <g className="wf-sprout-petal-ink" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M30.9 20.2 C26.6 17.4 25.6 9.4 30.2 5.2 C34.8 3.6 36.6 11.4 32.4 19.8" />
              <path d="M32.4 20.6 C36.2 15.8 44.4 13.6 47.6 17.6 C49.4 22.4 41.4 25.4 33.2 22.8" />
              <path d="M29.4 20.8 C25.2 16.2 17.2 14.6 14.4 18.8 C12.8 23.4 21 25.8 28.8 23" />
              <path d="M32.2 22.8 C37.4 25.2 42.6 30.4 39.4 33.6 C35.8 35.8 31.8 30.2 31.2 24.2" />
              <path d="M29.6 22.8 C24.4 25.4 19.6 30.6 22.8 33.8 C26.2 36 30.2 30.4 30.6 24.2" />
            </g>

            {/* Sunlit inner petal streaks */}
            <path className="wf-sprout-petal-inner" d="M30.9 18.8 C29.2 15.4 29.2 10.2 30.8 8.6 C32.4 9.2 32.8 14.6 31.6 18.8 Z" />
            <path className="wf-sprout-petal-inner" d="M33.4 21.2 C36.4 18.8 41.2 17.6 43.4 19 C43.2 20.8 38.4 22.4 33.8 22.2 Z" />
            <path className="wf-sprout-petal-inner" d="M28.4 21.2 C25.4 19 20.8 18 18.8 19.4 C19 21.2 23.6 22.6 28.2 22.2 Z" />

            {/* Warm center with tiny stamens */}
            <path className="wf-sprout-center" d="M30.9 18.4 C33.4 18.2 34.8 20 34.4 22 C34 23.9 32.2 24.8 30.4 24.4 C28.6 24 28 22.2 28.6 20.4 C29 19.2 29.8 18.5 30.9 18.4 Z" />
            <path className="wf-sprout-petal-ink" d="M30.9 18.4 C33.4 18.2 34.8 20 34.4 22 C34 23.9 32.2 24.8 30.4 24.4 C28.6 24 28 22.2 28.6 20.4 C29 19.2 29.8 18.5 30.9 18.4 Z" strokeWidth="0.75" />
            <circle cx="30.2" cy="20.8" r="0.6" fill="rgb(255 250 226 / 0.85)" />
            <circle cx="32.2" cy="21.6" r="0.55" fill="rgb(255 250 226 / 0.7)" />
            <circle cx="31.1" cy="23" r="0.5" fill="rgb(92 52 12 / 0.45)" />
          </g>
        </g>
      </svg>
    </span>
  );
}
