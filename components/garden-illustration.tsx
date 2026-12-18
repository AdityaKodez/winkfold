"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import { createSpringSystem, useReducedMotion, type SpringSpec } from "@/lib/motion";

export type GardenPlant = { readonly id: string; readonly x: number; readonly y: number; readonly rootX: number };
export type GardenPlantBoost = { readonly scale?: number; readonly lean?: number };
export type GardenIllustrationHandle = {
  setPourPoint: (point: { x: number; y: number } | null) => void;
};
const STEM_SPRING = { stiffness: 270, damping: 17, mass: 0.65 };

export default function GardenIllustration({
  source,
  plants,
  viewBox,
  foreground,
  boosts,
  className,
  handleRef,
}: {
  source: string;
  plants: readonly GardenPlant[];
  viewBox: string;
  foreground?: string;
  boosts?: Readonly<Record<string, GardenPlantBoost>>;
  className?: string;
  handleRef?: Ref<GardenIllustrationHandle>;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const useRefs = useRef<(SVGUseElement | null)[]>([]);
  const springsRef = useRef<ReturnType<typeof createSpringSystem<string>> | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const pourRef = useRef<{ x: number; y: number } | null>(null);
  const boostsRef = useRef<Readonly<Record<string, GardenPlantBoost>> | undefined>(boosts);
  const reducedMotion = useReducedMotion();
  const [blooming, setBlooming] = useState(false);

  const syncSprings = useCallback(() => {
    const sys = springsRef.current;
    if (!sys || reducedMotion) return;
    const pointer = pointerRef.current;
    const pour = pourRef.current;
    const currentBoosts = boostsRef.current;
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i];
      const dxHover = pointer ? p.x - pointer.x : 0;
      const hoverInfluence = Math.max(0, 1 - (pointer ? Math.hypot(dxHover, p.y - pointer.y) : Infinity) / 84);
      const dxPour = pour ? p.x - pour.x : 0;
      const pourInfluence = Math.max(0, 1 - (pour ? Math.hypot(dxPour, p.y - pour.y) : Infinity) / 76);
      const boost = currentBoosts?.[p.id];
      const angle =
        15 * hoverInfluence * Math.max(-1, Math.min(1, dxHover / 28)) +
        11 * pourInfluence * Math.max(-1, Math.min(1, dxPour / 24)) +
        (boost?.lean ?? 0);
      const scale = 1 + 0.075 * hoverInfluence + (boost?.scale ?? 0);
      sys.set(`a${i}`, angle);
      sys.set(`s${i}`, scale);
    }
  }, [plants, reducedMotion]);

  useImperativeHandle(handleRef, () => ({
    setPourPoint(point) {
      pourRef.current = point;
      syncSprings();
    },
  }), [syncSprings]);

  useEffect(() => {
    boostsRef.current = boosts;
    syncSprings();
  }, [boosts, syncSprings]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || blooming) return;
    if (typeof IntersectionObserver === "undefined") {
      const f = window.requestAnimationFrame(() => setBlooming(true));
      return () => window.cancelAnimationFrame(f);
    }
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setBlooming(true); obs.disconnect(); }
    }, { threshold: 0.08 });
    obs.observe(svg);
    return () => obs.disconnect();
  }, [blooming]);

  useEffect(() => {
    if (!blooming) return;
    const specs: Record<string, SpringSpec> = {};
    for (let i = 0; i < plants.length; i++) {
      specs[`a${i}`] = { ...STEM_SPRING, initial: 0, precision: 0.01 };
      specs[`s${i}`] = { ...STEM_SPRING, initial: 1, precision: 0.0005 };
    }
    const sys = createSpringSystem(specs, (vals) => {
      for (let i = 0; i < plants.length; i++) {
        const el = useRefs.current[i];
        if (el) el.style.transform = `rotate(${vals[`a${i}`].toFixed(2)}deg) scale(${vals[`s${i}`].toFixed(4)})`;
      }
    });
    springsRef.current = sys;
    return () => { sys.stop(); springsRef.current = null; };
  }, [blooming, plants]);

  function setPointer(point: { x: number; y: number } | null) {
    pointerRef.current = point;
    syncSprings();
  }

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      focusable="false"
      className={className ? `wf-docs-wildflowers ${className}` : "wf-docs-wildflowers"}
      data-blooming={blooming ? "true" : undefined}
      viewBox={viewBox}
      fill="none"
      onPointerMove={(e) => {
        if (reducedMotion || e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        const box = e.currentTarget.viewBox.baseVal;
        setPointer({ x: box.x + ((e.clientX - rect.left) / rect.width) * box.width, y: box.y + ((e.clientY - rect.top) / rect.height) * box.height });
      }}
      onPointerLeave={() => setPointer(null)}
      onPointerCancel={() => setPointer(null)}
    >
      {plants.map((plant, index) => (
        <g key={plant.id} style={{ "--i": index, "--lean": `${index % 2 ? 3 : -3}deg` } as CSSProperties}>
          <use ref={(el) => { useRefs.current[index] = el; }} href={`${source}#${plant.id}`} style={{ transformOrigin: `${plant.rootX}px 100%` }} />
        </g>
      ))}
      {foreground && <use href={`${source}#${foreground}`} />}
    </svg>
  );
}
