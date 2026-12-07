"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createSpringSystem, useReducedMotion, type SpringSpec } from "@/lib/motion";

export type GardenPlant = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly rootX: number;
};

const STEM_SPRING = { stiffness: 270, damping: 17, mass: 0.65 };

export default function GardenIllustration({
  source,
  plants,
  viewBox,
  foreground,
}: {
  source: string;
  plants: readonly GardenPlant[];
  viewBox: string;
  foreground?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const useRefs = useRef<(SVGUseElement | null)[]>([]);
  const springsRef = useRef<ReturnType<typeof createSpringSystem<string>> | null>(null);
  const reducedMotion = useReducedMotion();
  const [blooming, setBlooming] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || blooming) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setBlooming(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setBlooming(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, [blooming]);

  useEffect(() => {
    const specs: Record<string, SpringSpec> = {};
    for (let i = 0; i < plants.length; i++) {
      specs[`a${i}`] = { ...STEM_SPRING, initial: 0, precision: 0.01 };
      specs[`s${i}`] = { ...STEM_SPRING, initial: 1, precision: 0.0005 };
    }
    const sys = createSpringSystem(specs, (vals) => {
      for (let i = 0; i < plants.length; i++) {
        const el = useRefs.current[i];
        if (!el) continue;
        el.style.transform = `rotate(${vals[`a${i}`].toFixed(2)}deg) scale(${vals[`s${i}`].toFixed(4)})`;
      }
    });
    springsRef.current = sys;
    return () => {
      sys.stop();
      springsRef.current = null;
    };
  }, [plants]);

  function setPointer(point: { x: number; y: number } | null) {
    const sys = springsRef.current;
    if (!sys) return;
    for (let i = 0; i < plants.length; i++) {
      const plant = plants[i];
      const dx = point ? plant.x - point.x : 0;
      const dist = point ? Math.hypot(dx, plant.y - point.y) : Infinity;
      const influence = Math.max(0, 1 - dist / 84);
      sys.set(`a${i}`, 15 * influence * Math.max(-1, Math.min(1, dx / 28)));
      sys.set(`s${i}`, 1 + 0.075 * influence);
    }
  }

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      focusable="false"
      className="wf-docs-wildflowers"
      data-blooming={blooming ? "true" : undefined}
      viewBox={viewBox}
      fill="none"
      onPointerMove={(event) => {
        if (reducedMotion || event.pointerType !== "mouse") return;
        const svg = event.currentTarget;
        const rect = svg.getBoundingClientRect();
        const box = svg.viewBox.baseVal;
        setPointer({
          x: box.x + ((event.clientX - rect.left) / rect.width) * box.width,
          y: box.y + ((event.clientY - rect.top) / rect.height) * box.height,
        });
      }}
      onPointerLeave={() => setPointer(null)}
      onPointerCancel={() => setPointer(null)}
    >
      {plants.map((plant, index) => (
        <g
          key={plant.id}
          style={
            {
              "--i": index,
              "--lean": `${index % 2 ? 3 : -3}deg`,
            } as CSSProperties
          }
        >
          <use
            ref={(el) => {
              useRefs.current[index] = el;
            }}
            href={`${source}#${plant.id}`}
            style={{ transformOrigin: `${plant.rootX}px 100%` }}
          />
        </g>
      ))}
      {foreground && <use href={`${source}#${foreground}`} />}
    </svg>
  );
}
