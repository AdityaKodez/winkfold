"use client";

import { memo, useEffect, useRef } from "react";
import { createPhysicsSimulation, type LaunchFace, type PhysicsPiece } from "@/lib/physics-simulation";
import "./physics-field.css";

export type { LaunchFace };

const PhysicsField = memo(function PhysicsField({
  pieces, pool, launchRef, onDrop, colliderRef, onColliderImpact, entranceDelayMs = 380,
}: {
  pieces: PhysicsPiece[];
  pool?: PhysicsPiece[];
  onDrop?: (piece: PhysicsPiece, event: PointerEvent) => void;
  launchRef?: { current: LaunchFace | null };
  colliderRef?: { current: HTMLElement | null };
  onColliderImpact?: (intensity: number) => void;
  entranceDelayMs?: number;
}) {
  const field = useRef<HTMLDivElement>(null);
  const impactCallbackRef = useRef(onColliderImpact);
  const nextLaunchDirRef = useRef<-1 | 1>(-1);

  useEffect(() => { impactCallbackRef.current = onColliderImpact; }, [onColliderImpact]);

  useEffect(() => {
    const stage = field.current;
    if (!stage) return;
    let disposed = false;
    let teardown: (() => void) | undefined;
    const mountTime = performance.now();

    import("matter-js")
      .then(({ default: Matter }) => {
        if (disposed) return;
        teardown = createPhysicsSimulation(Matter, {
          stage, pieces, pool, launchRef, onDrop, colliderRef,
          impactCallbackRef, nextLaunchDirRef, entranceDelayMs, mountTime,
        });
      })
      .catch(() => { if (!disposed) stage.dataset.ready = ""; });

    return () => { disposed = true; teardown?.(); };
  }, [pieces, pool, launchRef, onDrop, colliderRef, entranceDelayMs]);

  return (
    <div className="physics-field" ref={field} role="group" aria-label="Draggable avatars">
      {pieces.map((piece, index) => (
        <button key={piece.id} type="button" className={`field-piece slot-${index}`} data-shape={piece.id.startsWith("blocks/") || piece.id.startsWith("stamps/") ? "block" : "round"} aria-label={`Toss ${piece.name}`}>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={piece.still} />
            <img src={piece.still} alt="" draggable={false} decoding="async" />
          </picture>
        </button>
      ))}
    </div>
  );
});

export default PhysicsField;
