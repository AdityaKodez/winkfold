"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import type { PhysicsPiece } from "@/lib/physics-simulation";
import { BlurReveal } from "./blur-text";

export type PreviewDrop = (piece: PhysicsPiece, event: PointerEvent) => void;

const COMMENTS = [
  { initials: "AJ", name: "Ari Jain", text: "Pushed the latest build." },
  { initials: "RK", name: "Reva Kim", text: "The eyes follow my cursor!" },
  { initials: "SM", name: "Sam Miller", text: "Okay, ship it." },
];

export default function ThreadPreview({ faces, dropRef }: {
  faces: readonly PhysicsPiece[];
  dropRef: RefObject<PreviewDrop | null>;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [dropped, setDropped] = useState<PhysicsPiece | null>(null);
  const [showFaces, setShowFaces] = useState(true);

  useEffect(() => {
    dropRef.current = (piece, { clientX, clientY }) => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect || clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
      setDropped(piece);
      setShowFaces(true);
      // The release click would immediately light-dismiss a popover opened on pointerup.
      requestAnimationFrame(() => panel.current?.showPopover());
    };
    return () => { dropRef.current = null; };
  }, [dropRef]);

  const preview = dropped ? [dropped, ...faces.filter((face) => face.id !== dropped.id).slice(0, 2)] : faces;

  return (
    <BlurReveal className="wf-thread" delay={0.64}>
      <button type="button" className="wf-thread-trigger" ref={trigger} popoverTarget={id}
        onClick={() => { setDropped(null); setShowFaces(true); }}>
        <span className="wf-thread-stack" aria-hidden="true">
          {COMMENTS.map(({ initials }) => <span key={initials} className="wf-thread-initial">{initials}</span>)}
        </span>
        <span className="wf-thread-hint">Swap initials</span>
        <span className="wf-thread-drop">Drop here</span>
      </button>
      <div id={id} ref={panel} popover="auto" className="wf-thread-panel" role="group" aria-label="Comment thread preview">
        <div className="wf-thread-head">
          <span>Comments</span>
          <button type="button" className="wf-thread-switch" onClick={() => setShowFaces(!showFaces)}>
            {showFaces ? "Show initials" : "Use Winkfold"}
          </button>
          <button type="button" className="wf-thread-close" popoverTarget={id} popoverTargetAction="hide" aria-label="Close preview">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4l8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {COMMENTS.map(({ initials, name, text }, i) => (
          <div className="wf-thread-comment" key={initials}>
            <span className="wf-thread-initial" aria-hidden="true">
              {initials}
              {showFaces && (
                <picture>
                  <source media={REDUCED_MOTION_QUERY} srcSet={preview[i].still} />
                  <img src={preview[i].src} width="32" height="32" alt="" />
                </picture>
              )}
            </span>
            <span><strong>{name}</strong>{text}</span>
          </div>
        ))}
      </div>
    </BlurReveal>
  );
}
