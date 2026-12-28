"use client";

import { useRef } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import { findAvatarPack, LIBRARY_PACKS } from "@/lib/avatar-packs";
import { useReducedMotion } from "@/lib/motion";

export const PLAYGROUND_VARIANTS = LIBRARY_PACKS.map(pack => pack.id);

export function packExample(pack: AvatarPack) {
  const meta = findAvatarPack(pack);
  if (!meta) throw new Error(`Missing avatar pack: ${pack}`);
  return {
    component: meta.component,
    importLine: `import { ${meta.component} } from "@winkfold/avatars/${pack}";`,
  };
}

export function PackChoices({ pack, onPick, faces }: {
  pack: AvatarPack;
  onPick: (option: AvatarPack) => void;
  faces: Partial<Record<AvatarPack, string>>;
}) {
  const reduced = useReducedMotion();
  const selected = useRef<SVGSVGElement>(null);

  function animatePick(button: HTMLButtonElement) {
    if (reduced) return;
    const face = button.querySelector(".wf-docs-try-avatar");
    face?.getAnimations().forEach(animation => animation.cancel());
    face?.animate([
      { transform: "none" },
      { transform: "scale(1.06,.82)", offset: .19 },
      { transform: "translateY(-4px) scale(.98,1.05) rotate(-4deg)", offset: .54 },
      { transform: "none" },
    ], { duration: 430, easing: "ease-in-out" });

    const previous = selected.current;
    const next = button.querySelector(".wf-docs-pack-line");
    if (!previous || !next || previous === next) return;

    // Read the visible stroke before cancelling an interrupted selection.
    const from = previous.getBoundingClientRect();
    previous.getAnimations().forEach(animation => animation.cancel());
    next.getAnimations().forEach(animation => animation.cancel());
    const to = next.getBoundingClientRect();
    if (!to.width) return;
    if (Math.abs(from.top - to.top) > 6) {
      const easing = "cubic-bezier(.22,.78,.25,1)";
      previous.animate([
        { opacity: 1, transform: "none" },
        { opacity: 1, transform: "translateX(50%) scaleX(.01)" },
      ], { duration: 145, easing });
      next.animate([
        { transform: "translateX(50%) scaleX(.02)" },
        { transform: "translateX(-4%) scaleX(1.08)", offset: .69 },
        { transform: "none" },
      ], { duration: 365, delay: 55, fill: "backwards", easing });
      return;
    }
    const dx = from.left - to.left;
    const stretch = Math.min(2.55, 1 + Math.abs(dx) * .38 / to.width);
    next.animate([
      { transform: `translateX(${dx}px) scaleX(${from.width / to.width})` },
      { transform: `translateX(${(dx - to.width * (stretch - 1)) / 2}px) scaleX(${stretch})`, offset: .4 },
      { transform: `translateX(${-Math.sign(dx) * 4}px) scaleX(.95)`, offset: .77 },
      { transform: "none" },
    ], { duration: 450, easing: "cubic-bezier(.32,0,.2,1)" });
  }

  return PLAYGROUND_VARIANTS.map(option => (
    <button key={option} type="button" className="wf-docs-preview-item wf-docs-try-pick"
      aria-pressed={pack === option} onClick={event => { animatePick(event.currentTarget); onPick(option); }}>
      <span className="wf-docs-try-avatar" style={faces[option] ? undefined : { width: 32, height: 32 }}
        dangerouslySetInnerHTML={faces[option] ? { __html: faces[option] } : undefined} />
      <span className="wf-docs-caption wf-docs-pack-label">
        {option}
        <svg ref={pack === option ? selected : null} className="wf-docs-pack-line" aria-hidden="true" viewBox="0 0 60 7" preserveAspectRatio="none">
          <path d="M2 4.6Q23 .5 58 3.9" fill="none" stroke="#ffca3a" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  ));
}
