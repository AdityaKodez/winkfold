"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createSpringSystem, useReducedMotion } from "@/lib/motion";

const star = "M704 125H982V345L882 374H856L704 353Z";
const glint = "M0-21Q1-2 16 0Q1 2 0 21Q-1 2-16 0Q-1-2 0-21Z";
const rays = [
  [-112, 260], [-91, 430], [-70, 322], [-52, 486], [-30, 314], [-8, 400],
  [16, 294], [37, 446], [56, 308], [76, 468], [94, 354], [111, 277],
];

// Shear the cast shadow away from the light, keeping its origin at the boots.
const shadowTransform = (lightX: number) => `matrix(1 0 ${(890 - lightX) / 120} 1 890 568)`;

export default function MissingStar({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  // Leave enough paint below the viewport for the corners to swing through the globe's arc.
  const viewHeight = height - 32;
  const id = useId();
  const reduced = useReducedMotion();
  const sceneRef = useRef<HTMLButtonElement>(null);
  const held = useRef<SVGGElement>(null);
  const reflection = useRef<SVGGElement>(null);
  const shadow = useRef<SVGGElement>(null);
  const spring = useRef<ReturnType<typeof createSpringSystem<"tilt">> | null>(null);
  const [wish, setWish] = useState(0);
  const [maskSrc, setMaskSrc] = useState<string | null>(null);
  const artwork = <foreignObject width={width} height={height}>{children}</foreignObject>;
  const paint = <g clipPath={`url(#${id}-star)`}>{artwork}</g>;

  useEffect(() => {
    const img = sceneRef.current?.querySelector("img");
    if (!img) return;

    const updateMask = () => setMaskSrc(img.currentSrc || null);
    img.addEventListener("load", updateMask);
    if (img.complete) updateMask();
    return () => img.removeEventListener("load", updateMask);
  }, []);

  useEffect(() => {
    const target = held.current;
    const pool = reflection.current;
    const shade = shadow.current;
    if (!target || !pool || !shade || reduced) return;
    const motion = createSpringSystem({ tilt: { stiffness: 195, damping: 15, mass: 0.8 } }, ({ tilt }) => {
      target.setAttribute("transform", `rotate(${tilt} 869 374)`);
      // Project the star's center (850, 265) around the hand onto the ground at y=568.
      const angle = tilt * Math.PI / 180;
      const lightX = 869 - 19 * Math.cos(angle) + 109 * Math.sin(angle);
      pool.setAttribute("transform", `translate(${lightX - 850} 0)`);
      shade.setAttribute("transform", shadowTransform(lightX));
    });
    spring.current = motion;
    return () => {
      motion.stop();
      spring.current = null;
      target.removeAttribute("transform");
      pool.removeAttribute("transform");
      shade.setAttribute("transform", shadowTransform(850));
    };
  }, [reduced]);

  function follow(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "touch") return;
    const scene = event.currentTarget;
    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const distance = Math.hypot(x * width - 850, y * viewHeight - 265);
    const intensity = 1 / (1 + (distance / 275) ** 2);
    scene.style.setProperty("--radiance", String(0.18 + 0.82 * intensity));
    if (reduced) return;
    spring.current?.set("tilt", Math.max(-16, Math.min(20, (x - 0.47) * 58)));
    scene.style.setProperty("--trail", `translate(${x * width}px, ${y * viewHeight}px)`);
  }

  return (
    <button
      ref={sceneRef}
      type="button"
      className="wf-missing-star"
      aria-label="Make a wish and scatter stars"
      onPointerMove={follow}
      onPointerLeave={() => spring.current?.set("tilt", 0)}
      onClick={() => setWish(n => n + 1)}
    >
      <svg aria-hidden="true" viewBox={`0 0 ${width} ${viewHeight}`}>
        <defs>
          {/* The fixed strip under the boots covers the notch in the moving globe. */}
          <clipPath id={`${id}-globe`}>
            <path d="M0 560H862V570H916V560H1774V887H0Z" />
          </clipPath>
          <clipPath id={`${id}-sky`}>
            <path clipRule="evenodd" d={`M0 0H1774V550H970V574H810V550H0Z${star}`} />
          </clipPath>
          <clipPath id={`${id}-star`}><path d={star} /></clipPath>
          {/* Spread the painted silhouette at three scales, keeping the paper grain in the center. */}
          <filter id={`${id}-bloom`} filterUnits="userSpaceOnUse" x="450" y="-120" width="800" height="760" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="78" result="haze" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="26" result="glow" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="edge" />
            <feMerge>
              <feMergeNode in="haze" />
              <feMergeNode in="glow" />
              <feMergeNode in="edge" />
            </feMerge>
          </filter>
          <radialGradient id={`${id}-light`}>
            <stop stopColor="#fffef2" stopOpacity=".94" />
            <stop offset=".38" stopColor="#fff6ba" stopOpacity=".66" />
            <stop offset=".7" stopColor="#ffcd61" stopOpacity=".22" />
            <stop offset="1" stopColor="#ffa436" stopOpacity="0" />
          </radialGradient>
          <mask id={`${id}-core`} maskUnits="userSpaceOnUse" x="700" y="120" width="290" height="260" style={{ maskType: "alpha" }}>
            {maskSrc && <image href={maskSrc} width={width} height={height} clipPath={`url(#${id}-star)`} />}
          </mask>
          <mask id={`${id}-figure`} maskUnits="userSpaceOnUse" x="836" y="374" width="170" height="171" style={{ maskType: "alpha" }}>
            {maskSrc && <image href={maskSrc} width={width} height={height} />}
          </mask>
          <linearGradient id={`${id}-shade`} x2="0" y2="1">
            <stop stopColor="#352241" stopOpacity=".44" />
            <stop offset="1" stopColor="#352241" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-surface`}>
            <path d="M420 680Q875 448 1350 680V855H420Z" />
          </clipPath>
          <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <g className="wf-wish-globe" clipPath={`url(#${id}-globe)`}>{artwork}</g>
        <g clipPath={`url(#${id}-sky)`}>{artwork}</g>
        <g className="wf-wish-light">
          <g clipPath={`url(#${id}-surface)`}>
            <g ref={reflection}>
              <ellipse cx="850" cy="572" rx="335" ry="105" fill={`url(#${id}-light)`} opacity=".72" />
            </g>
            <g fill="#3a2447" filter={`url(#${id}-soft)`}>
              <g ref={shadow} transform={shadowTransform(850)}>
                <path d="M-22 0H-8L-4 23H5L9 0H23L19 24Q43 85 0 87Q-40 86-17 24Z" fill={`url(#${id}-shade)`} />
              </g>
              <ellipse cx="890" cy="570" rx="26" ry="5" opacity=".62" />
            </g>
          </g>
          <g mask={`url(#${id}-figure)`}>
            <ellipse cx="870" cy="374" rx="90" ry="160" fill={`url(#${id}-light)`} opacity=".42" />
            <path d="M882 416Q882 382 904 383Q920 380 934 397" fill="none" stroke="#ffdf8d" strokeWidth="9" filter={`url(#${id}-soft)`} />
          </g>
        </g>
        <g ref={held}>
          <g className="wf-wish-star">
            <g className="wf-wish-light wf-wish-bloom" filter={`url(#${id}-bloom)`}>{paint}</g>
            {paint}
            <ellipse className="wf-wish-light" cx="850" cy="265" rx="161" ry="154" fill={`url(#${id}-light)`} mask={`url(#${id}-core)`} />
          </g>
          {wish > 0 && (
            <g key={wish} transform={`translate(850 265) rotate(${wish % 2 ? -5 : 5})`}>
              <circle className="wf-wish-flash" r="215" fill={`url(#${id}-light)`} />
              {rays.map(([angle, distance], i) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  <path
                    className="wf-wish-ray"
                    d={glint}
                    fill={i % 3 ? "#f5b638" : "#8e9ee7"}
                    style={{ "--flight": `-${distance}px`, animationDelay: `${(i % 4) * 42}ms` } as CSSProperties}
                  />
                </g>
              ))}
            </g>
          )}
        </g>
        <g className="wf-wish-trail" fill="#ffc544">
          <g><path d={glint} transform="translate(-19 -27) scale(.86)" /></g>
          <g><path d={glint} transform="translate(22 -6) scale(.56)" /></g>
          <g><path d={glint} transform="translate(-26 12) scale(.38)" /></g>
        </g>
      </svg>
    </button>
  );
}
