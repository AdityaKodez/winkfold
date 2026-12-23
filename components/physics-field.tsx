"use client";

import { memo, useEffect, useRef } from "react";
import { loadFieldArt, stillBundle } from "@/lib/field-art";
import type { LaunchFace, PhysicsPiece } from "@/lib/physics-simulation";
import "./physics-field.css";

export type { LaunchFace };

const PhysicsField = memo(function PhysicsField({
  pieces, pool, launchRef, colliderRef, onColliderImpact, onEntranceComplete, entranceDelayMs = 380,
}: {
  pieces: PhysicsPiece[];
  pool?: PhysicsPiece[];
  launchRef?: { current: LaunchFace | null };
  colliderRef?: { current: HTMLElement | null };
  onColliderImpact?: (intensity: number) => void;
  onEntranceComplete: () => void;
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
    const controller = new AbortController();
    let stills: Record<string, string> | null = null;
    let pendingStills: ReturnType<typeof loadFieldArt> | null = null;

    // Yield one frame so initial hero paint completes before parsing Matter.js and physics code.
    let timer: number | undefined;
    let initTimer: number | undefined;
    const raf = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        if (disposed) return;
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          pendingStills = loadFieldArt(stillBundle, controller.signal);
          void pendingStills.then(bundle => { stills = bundle; });
        }
        Promise.all([import("matter-js"), import("@/lib/physics-simulation")])
          .then(([{ default: Matter }, { createPhysicsSimulation }]) => {
            if (disposed) return;
            // Separate Matter.js module evaluation from world initialization.
            initTimer = window.setTimeout(() => {
              if (disposed) return;
              teardown = createPhysicsSimulation(Matter, {
                stage, pieces, pool, launchRef, colliderRef, onEntranceComplete,
                impactCallbackRef, nextLaunchDirRef, entranceDelayMs, mountTime,
                initialStills: stills, pendingStills, signal: controller.signal,
              });
            }, 0);
          })
          .catch((error) => {
            if (disposed) return;
            console.error("Unable to start avatar physics", error);
            stage.querySelectorAll<HTMLImageElement>(".field-piece img").forEach((img, i) => {
              if (pieces[i]) img.src = pieces[i].still;
            });
            stage.dataset.ready = "";
            onEntranceComplete();
          });
      }, 240);
    });

    return () => {
      disposed = true;
      controller.abort();
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.clearTimeout(initTimer);
      teardown?.();
    };
  }, [pieces, pool, launchRef, colliderRef, onEntranceComplete, entranceDelayMs]);

  return (
    <div className="physics-field" ref={field} role="group" aria-label="Draggable avatars">
      {pieces.map((piece, index) => (
        <button key={piece.id} type="button" className={`field-piece slot-${index}`} data-shape={piece.id.startsWith("blocks/") || piece.id.startsWith("stamps/") ? "block" : "round"} aria-label={`Toss ${piece.name}`}>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={piece.still} />
            <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" alt="" draggable={false} decoding="async" />
          </picture>
        </button>
      ))}
    </div>
  );
});

export default PhysicsField;
