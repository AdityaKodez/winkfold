import type { MouseEvent, Ref } from "react";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";

export function CopyIcon({ sheetsClass, checkClass }: { sheetsClass: string; checkClass: string }) {
  return (
    <>
      <svg className={`wf-sheets ${sheetsClass}`} viewBox="0 0 18 18" fill="none">
        <rect x="6" y="6" width="9" height="9" rx="1.75" />
        <path d="M11.5 3.75A1.75 1.75 0 0 0 9.75 2H4a2 2 0 0 0-2 2v5.75a1.75 1.75 0 0 0 1.75 1.75" />
      </svg>
      <svg className={`wf-tick ${checkClass}`} viewBox="0 0 18 18" fill="none">
        <path pathLength="1" d="m4 9.25 3.25 3.25L14 5.75" />
      </svg>
    </>
  );
}

export function DisclosureChevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m5.5 3.5 4.5 4.5-4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ExternalArrow({ className, strokeWidth = 1.45 }: { className: string; strokeWidth?: number }) {
  return (
    <svg className={className} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function animateDownload(event: MouseEvent<HTMLAnchorElement>, delay = 0) {
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;
  const icon = event.currentTarget.querySelector("svg");
  if (!icon) return;
  icon.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  icon.firstElementChild?.animate([
    { transform: "none" },
    { transform: "translateY(-2px)", offset: 0.23 },
    { transform: "translateY(2.5px)", offset: 0.55 },
    { transform: "none" },
  ], { duration: 340, delay, easing: "ease-in-out" });
  icon.lastElementChild?.animate([
    { transform: "none" },
    { transform: "translateY(1px) scaleX(1.14) scaleY(.68)" },
    { transform: "none" },
  ], { duration: 240, delay: delay + 100, easing: "ease-out" });
}

export function DownloadIcon({ size }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" overflow="visible"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2.5v7.25M5 7.25 8 10.25l3-3" />
      <path style={{ transformOrigin: "8px 13px" }} d="M2.75 11.75v1a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-1" />
    </svg>
  );
}

export function SimpleCopyIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.75 10.5h-.5A1.25 1.25 0 0 1 2 9.25v-6A1.25 1.25 0 0 1 3.25 2h6A1.25 1.25 0 0 1 10.5 3.25v.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.25 8.5 6.4 11.65 12.75 4.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Matching cubic segments let the sun's right edge fold into the crescent.
const SUN = "M9 5.9C10.7 5.9 12.1 7.3 12.1 9C12.1 10.7 10.7 12.1 9 12.1C7.3 12.1 5.9 10.7 5.9 9C5.9 7.3 7.3 5.9 9 5.9Z";
const MOON = "M8.6 3C7.2 7.6 10.9 11.4 15 10.2C14.5 13.1 12 15.1 9 15.1C5.6 15.1 2.9 12.4 2.9 9C2.9 5.8 5.4 3.2 8.6 3Z";

export function ThemeIcon({ dark, className, size = 16, ref }: { dark: boolean; className?: string; size?: number; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className={className} aria-hidden="true" width={size} height={size} viewBox="0 0 18 18"
      fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={dark ? MOON : SUN} />
      <path opacity={dark ? 0 : 1} style={{ transformOrigin: "9px 9px" }} d="m9 2.1.1 1.4M9 14.6l-.1 1.3M2.1 9.1l1.3-.1M14.6 8.9l1.3.1M4.1 4.1l1 1m7.8 7.8 1 1m.1-9.8-1 1m-7.9 7.8-1 1" />
    </svg>
  );
}

export function animateThemeIcon(icon: SVGSVGElement, toDark: boolean) {
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;
  const [disc, rays] = icon.querySelectorAll("path");
  const running = [...disc.getAnimations(), ...rays.getAnimations()];
  if (running.length) {
    running.forEach(animation => animation.reverse());
    return;
  }
  const direction = toDark ? "normal" : "reverse";
  // Theme changes disable CSS transitions across the page, so the morph runs through WAAPI.
  if (CSS.supports("d", `path("${SUN}")`)) {
    disc.animate([{ d: `path("${SUN}")` }, { d: `path("${MOON}")` }],
      { duration: 310, direction, easing: "ease-in-out" });
  }
  rays.animate([
    { transform: "none", opacity: 1 },
    { transform: "rotate(-26deg) scale(.5)", opacity: 0, offset: 0.52 },
    { transform: "rotate(-26deg) scale(.5)", opacity: 0 },
  ], { duration: 310, direction, easing: "ease-in-out" });
}