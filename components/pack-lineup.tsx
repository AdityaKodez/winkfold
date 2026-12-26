"use client";

import { memo, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent } from "react";
import WinkfoldAvatar, { type AvatarProps } from "@winkfold/avatars/art/react";
import type { AvatarPack, AvatarShape } from "@winkfold/avatars/art";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { useReducedMotion } from "@/lib/motion";
import "./pack-lineup.css";

const Avatar = memo(WinkfoldAvatar);

// Empty space below and above each pack's native silhouettes, as a percentage of the artwork.
// Dropping each pack by its own space keeps the whole row on the field instead of hovering over it.
const NATIVE_SPACE: Record<AvatarPack, readonly [feet: number, head: number]> = {
  petals: [1, 1], planets: [0, 0], bauhaus: [11, 6], blots: [0, 0], doodles: [9, 7],
  profiles: [12, 7], bloom: [15, 6], blocks: [0, 0], pixels: [10, 4], stamps: [3, 3],
};

function spaceAround(pack: AvatarPack, shape: AvatarShape) {
  // Other shapes fill their frame. Pixels keeps its stepped edge in all of them.
  return shape === "auto" || pack === "pixels" ? NATIVE_SPACE[pack] : [0, 0] as const;
}

export default function PackLineup({ name, variant, shape, colors, onPick }: {
  name: string;
  variant: AvatarPack;
  shape: AvatarShape;
  colors: AvatarProps["colors"];
  onPick: (pack: AvatarPack) => void;
}) {
  const reduced = useReducedMotion();
  // Undefined until the first interaction, so a restored pack appears in place without sliding there.
  const [pointed, setPointed] = useState<number | null>();
  const selected = LIBRARY_PACKS.findIndex(pack => pack.id === variant);
  const tagged = pointed ?? selected;

  function place(index: number) {
    const [feet, head] = spaceAround(LIBRARY_PACKS[index].id, shape);
    // Faces before the selected one keep their side, and faces after it make room.
    const shift = index < selected ? 0 : index === selected ? 0.5 : 1;
    return { "--i": index, "--shift": shift, "--feet": feet, "--head": head } as CSSProperties;
  }

  function point(event: PointerEvent | FocusEvent, index: number | null) {
    // A tap selects straight away, so touch never needs a hover state.
    if ("pointerType" in event && event.pointerType === "touch") return;
    setPointed(index);
  }

  function pick(event: MouseEvent<HTMLButtonElement>, pack: AvatarPack) {
    // The tag follows the new selection, even if another face still has keyboard focus.
    setPointed(null);
    onPick(pack);
    if (reduced) return;
    const face = event.currentTarget.querySelector(".wf-lineup-face");
    face?.getAnimations().filter(animation => !(animation instanceof CSSTransition)).forEach(animation => animation.cancel());
    face?.animate([
      { transform: "none" },
      { transform: "scale(1.07, .8)", offset: 0.19 },
      { transform: "translateY(-7px) scale(.97, 1.05) rotate(-4deg)", offset: 0.54 },
      { transform: "none" },
    ], { duration: 430, easing: "ease-in-out" });
  }

  return (
    <div className="wf-lineup" data-live={pointed === undefined ? undefined : "true"} style={{ "--count": LIBRARY_PACKS.length } as CSSProperties}>
      <div className="wf-lineup-row" role="group" aria-label="Avatar style" onPointerLeave={event => point(event, null)}>
        {LIBRARY_PACKS.map((pack, index) => (
          <button
            key={pack.id}
            type="button"
            className="wf-lineup-pick"
            style={place(index)}
            aria-label={pack.label}
            aria-pressed={index === selected}
            data-pointed={index === pointed ? "true" : undefined}
            onPointerEnter={event => point(event, index)}
            onFocus={event => point(event, index)}
            onBlur={event => point(event, null)}
            onClick={event => pick(event, pack.id)}
          >
            <span className="wf-lineup-face">
              <Avatar
                name={name} variant={pack.id} shape={shape} colors={colors} size={56} interactive
                motion={index === selected ? "auto" : "hover"} embedStyles={false} role="presentation" tabIndex={-1}
              />
            </span>
          </button>
        ))}
      </div>
      <span className="wf-lineup-tag" data-selected={tagged === selected ? "true" : undefined} style={place(tagged)} aria-hidden="true">
        <span className="wf-lineup-tag-pill"><span key={tagged}>{LIBRARY_PACKS[tagged].label}</span></span>
      </span>
    </div>
  );
}
