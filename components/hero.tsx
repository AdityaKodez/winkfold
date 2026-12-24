"use client";

import IntentLink from "@/components/intent-link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultHeroSlug } from "@/lib/hero-lineup";
import { createSpringSystem, REDUCED_MOTION_QUERY, useReducedMotion } from "@/lib/motion";
import type { TitleSponsor } from "@/lib/title-sponsor";
import { BlurReveal, BlurText } from "./blur-text";
import CtaSprout from "./cta-sprout";
import InstallCommand from "./install-command";
import PageCurl from "./page-curl";
import type { LaunchFace } from "./physics-field";
import { SponsorSlot } from "./sponsor-pill";
import "./hero.css";

const PhysicsField = dynamic(() => import("./physics-field"));

type LineupEntry = readonly [pack: string, name: string, slug?: string];
function heroAvatar([pack, name, slug = defaultHeroSlug(name)]: LineupEntry) {
  return {
    id: `${pack}/${slug}`, pack, name,
    src: `/art/${pack}/animated/${slug}.svg${process.env.WINKFOLD_ART_QUERY ?? ""}`,
    still: `/art/${pack}/still/${slug}.svg${process.env.WINKFOLD_ART_QUERY ?? ""}`,
  };
}
type Avatar = ReturnType<typeof heroAvatar>;
const FACE_SPRING = { stiffness: 360, damping: 24, mass: 0.6 };
const IMPACT_SPRING = { stiffness: 520, damping: 24, mass: 0.5 };
const preloadedHeroUrls = new Set<string>();

const getPackLabel = ({ pack }: Avatar) => pack[0].toUpperCase() + pack.slice(1);
const noop = () => {};

export default function Hero({ lineup, pieceIndices, packageName, titleSponsor }: {
  lineup: LineupEntry[]; pieceIndices: number[]; packageName: string; titleSponsor: TitleSponsor | null;
}) {
  const faces = useMemo(() => lineup.map(heroAvatar), [lineup]);
  const pieces = useMemo(() => pieceIndices.map((i) => faces[i]), [faces, pieceIndices]);
  const reducedMotion = useReducedMotion();
  const launchRef = useRef<LaunchFace | null>(null);
  const actionsRef = useRef<HTMLElement>(null);
  const faceBtnRef = useRef<HTMLButtonElement>(null);
  const actionsImpactRef = useRef<HTMLDivElement>(null);
  const impactResetRef = useRef<number | undefined>(undefined);
  const faceExitTimerRef = useRef<number | undefined>(undefined);
  const faceTagDelayRef = useRef<number | undefined>(undefined);
  const springsRef = useRef<ReturnType<typeof createSpringSystem<"rotate" | "x" | "y" | "scale" | "dip">> | null>(null);

  const [faceState, setFaceState] = useState<{ index: number; departing: Avatar | null; entrance: "initial" | "swap" | "pop" }>({ index: 0, departing: null, entrance: "initial" });
  const [hoveredPill, setHoveredPill] = useState<"library" | "command" | null>(null);
  const [copiedAt, setCopiedAt] = useState(-Infinity);
  const handleCopied = useCallback(() => setCopiedAt(performance.now()), []);
  const [faceHovered, setFaceHovered] = useState(false);
  const [faceTagOpen, setFaceTagOpen] = useState(false);
  const [faceTagMounted, setFaceTagMounted] = useState(false);
  const [faceFocused, setFaceFocused] = useState(false);

  // UX #1: Minimal inline live seed preview
  const [seedInput, setSeedInput] = useState("");
  const [debouncedSeed, setDebouncedSeed] = useState("");

  useEffect(() => {
    const trimmed = seedInput.trim();
    const timer = window.setTimeout(() => setDebouncedSeed(trimmed), trimmed ? 160 : 0);
    return () => window.clearTimeout(timer);
  }, [seedInput]);

  const customFace = useMemo<Avatar | null>(() => {
    if (!debouncedSeed) return null;
    const encoded = encodeURIComponent(debouncedSeed);
    return {
      id: `seed/${debouncedSeed}`,
      pack: "seed",
      name: debouncedSeed,
      src: `/api/avatar?name=${encoded}&size=128`,
      still: `/api/avatar?name=${encoded}&size=128&motion=still`,
    };
  }, [debouncedSeed]);

  const activeFace = customFace ?? faces[faceState.index] ?? faces[0];
  const showFaceTag = faceTagOpen || faceFocused;

  useEffect(() => {
    const sys = createSpringSystem(
      {
        rotate: { ...FACE_SPRING, initial: -6, precision: 0.01 },
        x: { ...FACE_SPRING, initial: 0, precision: 0.01 },
        y: { ...FACE_SPRING, initial: 0, precision: 0.01 },
        scale: { ...FACE_SPRING, initial: 1, precision: 0.0005 },
        dip: { ...IMPACT_SPRING, initial: 0, precision: 0.01 },
      },
      (v) => {
        if (faceBtnRef.current) faceBtnRef.current.style.transform = `translate3d(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px, 0) rotate(${v.rotate.toFixed(2)}deg) scale(${v.scale.toFixed(4)})`;
        if (actionsImpactRef.current) actionsImpactRef.current.style.transform = v.dip === 0 ? "" : `translate3d(0, ${v.dip.toFixed(2)}px, 0)`;
      }
    );
    springsRef.current = sys;
    return () => {
      sys.stop();
      springsRef.current = null;
      window.clearTimeout(impactResetRef.current);
      window.clearTimeout(faceExitTimerRef.current);
      window.clearTimeout(faceTagDelayRef.current);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) springsRef.current?.jump({ rotate: -6, x: 0, y: 0, scale: 1, dip: 0 });
  }, [reducedMotion]);

  const advanceFace = useCallback((runaway: boolean) => {
    window.clearTimeout(faceExitTimerRef.current);
    setFaceState((curr) => ({
      index: (curr.index + 1) % faces.length,
      departing: runaway ? null : (faces[curr.index] ?? null),
      entrance: runaway ? "pop" : "swap",
    }));
    if (!runaway) {
      faceExitTimerRef.current = window.setTimeout(
        () => setFaceState((curr) => (curr.departing ? { ...curr, departing: null } : curr)),
        reducedMotion ? 150 : 220
      );
    }
  }, [faces, reducedMotion]);

  const handleColliderImpact = useCallback((intensity: number) => {
    if (reducedMotion) return;
    springsRef.current?.set("dip", 1.1 + intensity * 1.4);
    window.clearTimeout(impactResetRef.current);
    impactResetRef.current = window.setTimeout(() => springsRef.current?.set("dip", 0), 75);
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || showFaceTag || customFace || faces.length < 2) return;
    const timer = window.setTimeout(() => advanceFace(false), 4000);
    return () => window.clearTimeout(timer);
  }, [faceState.index, reducedMotion, showFaceTag, customFace, faces.length, advanceFace]);

  useEffect(() => {
    if (faces.length < 2) return;
    const next = faces[(faceState.index + 1) % faces.length];
    const url = reducedMotion ? next.still : next.src;
    if (preloadedHeroUrls.has(url)) return;
    const delay = faceState.index === 0 ? 1500 : 0;
    const timer = window.setTimeout(() => {
      const image = new window.Image();
      image.onload = () => preloadedHeroUrls.add(url);
      image.src = url;
    }, delay);
    return () => window.clearTimeout(timer);
  }, [faces, faceState.index, reducedMotion]);

  const handleCommandHover = useCallback(
    (hovering: boolean) => setHoveredPill(hovering ? "command" : (c) => (c === "command" ? null : c)),
    []
  );

  function resetFaceHover() {
    setFaceHovered(false);
    window.clearTimeout(faceTagDelayRef.current);
    setFaceTagOpen(false);
    if (reducedMotion) return;
    springsRef.current?.set("rotate", -6);
    springsRef.current?.set("x", 0);
    springsRef.current?.set("y", 0);
    springsRef.current?.set("scale", 1);
  }

  return (
    <main className="wf-hero">
      <div className="wf-surface" aria-hidden="true">
        <div className="wf-sunlight-glow" />
        {/* Hand-drawn Evening Primrose cluster along the upper-right edge (dark mode only) */}
        <svg className="wf-evening-flora" viewBox="0 0 250 470" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="wf-ep-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff" />
              <stop offset="78%" stopColor="#fff" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <mask id="wf-ep-mask">
              <rect width="250" height="470" fill="url(#wf-ep-fade)" />
            </mask>
          </defs>
          <g mask="url(#wf-ep-mask)">
            {/* Stems */}
            <path className="wf-ep-stem" d="M214 -6 C206 60 214 120 204 184 C196 240 206 300 198 360 C194 400 200 440 196 470" strokeWidth="3" strokeLinecap="round" />
            <path className="wf-ep-stem" d="M204 196 C186 214 166 226 146 236" strokeWidth="2.2" strokeLinecap="round" />
            <path className="wf-ep-stem" d="M201 300 C180 306 160 318 142 334" strokeWidth="2.2" strokeLinecap="round" />
            <path className="wf-ep-stem" d="M206 118 C222 128 234 140 244 154" strokeWidth="2" strokeLinecap="round" />
            <path className="wf-ep-stem" d="M252 -4 C246 40 240 78 236 112" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />

            {/* Lance-shaped leaves */}
            <g className="wf-ep-ink" strokeWidth="1" strokeLinejoin="round">
              <path className="wf-ep-leaf" d="M207 150 C186 138 160 140 142 156 C160 170 188 168 207 150 Z" />
              <path className="wf-ep-leaf-lit" d="M203 232 C222 218 240 218 252 228 C238 244 218 246 203 232 Z" />
              <path className="wf-ep-leaf" d="M201 262 C178 252 152 258 136 276 C156 286 184 280 201 262 Z" />
              <path className="wf-ep-leaf-lit" d="M200 330 C220 316 240 318 252 330 C236 344 216 344 200 330 Z" />
              <path className="wf-ep-leaf" d="M198 372 C176 362 150 368 134 386 C154 396 182 390 198 372 Z" />
              <path className="wf-ep-leaf-lit" d="M198 420 C216 408 236 410 248 422 C232 436 212 434 198 420 Z" />
              <path className="wf-ep-leaf" d="M208 96 C224 84 240 86 250 96 C238 108 220 108 208 96 Z" />
            </g>
            <g className="wf-ep-ink" strokeWidth="0.7" strokeLinecap="round" opacity="0.7">
              <path d="M204 151 C186 152 166 154 148 156" />
              <path d="M199 263 C180 266 160 270 142 276" />
              <path d="M196 373 C178 376 158 380 140 386" />
            </g>

            {/* Buds near the stem tips */}
            <path className="wf-ep-bud wf-ep-ink" d="M214 -2 C206 6 206 20 213 28 C220 20 221 6 214 -2 Z" strokeWidth="0.9" />
            <path className="wf-ep-bud wf-ep-ink" d="M236 104 C229 111 229 123 236 130 C243 123 243 111 236 104 Z" strokeWidth="0.9" />

            {/* Evening primrose blossoms: four broad, slightly notched petals */}
            <g className="wf-ep-ink" strokeWidth="1" strokeLinejoin="round">
              <g transform="translate(176 72) rotate(-12)">
                <path className="wf-ep-petal" d="M0 -4 C-14 -8 -24 -22 -18 -32 C-14 -38 -6 -36 -2 -30 C0 -34 4 -34 6 -30 C12 -37 21 -36 22 -28 C24 -18 12 -8 0 -4 Z" />
                <path className="wf-ep-petal-lit" d="M4 0 C10 -12 24 -18 32 -12 C38 -6 34 6 24 8 C18 10 10 6 4 0 Z" />
                <path className="wf-ep-petal" d="M0 4 C12 10 18 24 12 32 C6 38 -4 34 -6 26 C-8 32 -14 32 -17 27 C-22 18 -12 8 0 4 Z" />
                <path className="wf-ep-petal-deep" d="M-4 0 C-12 10 -26 16 -33 9 C-38 3 -34 -8 -24 -10 C-16 -12 -9 -6 -4 0 Z" />
                <circle className="wf-ep-throat" r="6.5" />
                <path d="M0 0 L-3 -4 M0 0 L3.5 -3 M0 0 L2 4.5 M0 0 L-4 2.5" stroke="#b8641a" strokeWidth="0.9" strokeLinecap="round" />
              </g>
              <g transform="translate(146 236) rotate(18) scale(0.86)">
                <path className="wf-ep-petal-lit" d="M0 -4 C-14 -8 -24 -22 -18 -32 C-14 -38 -6 -36 -2 -30 C0 -34 4 -34 6 -30 C12 -37 21 -36 22 -28 C24 -18 12 -8 0 -4 Z" />
                <path className="wf-ep-petal" d="M4 0 C10 -12 24 -18 32 -12 C38 -6 34 6 24 8 C18 10 10 6 4 0 Z" />
                <path className="wf-ep-petal-deep" d="M0 4 C12 10 18 24 12 32 C6 38 -4 34 -6 26 C-8 32 -14 32 -17 27 C-22 18 -12 8 0 4 Z" />
                <path className="wf-ep-petal" d="M-4 0 C-12 10 -26 16 -33 9 C-38 3 -34 -8 -24 -10 C-16 -12 -9 -6 -4 0 Z" />
                <circle className="wf-ep-throat" r="6.5" />
                <path d="M0 0 L-3 -4 M0 0 L3.5 -3 M0 0 L2 4.5 M0 0 L-4 2.5" stroke="#b8641a" strokeWidth="0.9" strokeLinecap="round" />
              </g>
              <g transform="translate(140 336) rotate(-24) scale(0.74)">
                <path className="wf-ep-petal" d="M0 -4 C-14 -8 -24 -22 -18 -32 C-14 -38 -6 -36 -2 -30 C0 -34 4 -34 6 -30 C12 -37 21 -36 22 -28 C24 -18 12 -8 0 -4 Z" />
                <path className="wf-ep-petal-lit" d="M4 0 C10 -12 24 -18 32 -12 C38 -6 34 6 24 8 C18 10 10 6 4 0 Z" />
                <path className="wf-ep-petal" d="M0 4 C12 10 18 24 12 32 C6 38 -4 34 -6 26 C-8 32 -14 32 -17 27 C-22 18 -12 8 0 4 Z" />
                <path className="wf-ep-petal-deep" d="M-4 0 C-12 10 -26 16 -33 9 C-38 3 -34 -8 -24 -10 C-16 -12 -9 -6 -4 0 Z" />
                <circle className="wf-ep-throat" r="6.5" />
              </g>
              <g transform="translate(236 150) rotate(30) scale(0.5)">
                <path className="wf-ep-petal-lit" d="M0 -4 C-14 -8 -24 -22 -18 -32 C-14 -38 -6 -36 -2 -30 C0 -34 4 -34 6 -30 C12 -37 21 -36 22 -28 C24 -18 12 -8 0 -4 Z" />
                <path className="wf-ep-petal" d="M4 0 C10 -12 24 -18 32 -12 C38 -6 34 6 24 8 C18 10 10 6 4 0 Z" />
                <path className="wf-ep-petal" d="M0 4 C12 10 18 24 12 32 C6 38 -4 34 -6 26 C-8 32 -14 32 -17 27 C-22 18 -12 8 0 4 Z" />
                <path className="wf-ep-petal-deep" d="M-4 0 C-12 10 -26 16 -33 9 C-38 3 -34 -8 -24 -10 C-16 -12 -9 -6 -4 0 Z" />
                <circle className="wf-ep-throat" r="6.5" />
              </g>
            </g>
          </g>
        </svg>
      </div>

      <div className="wf-overlay">
        <div className="wf-center">
          <h1 className="wf-headline">
            <span className="wf-headline-line"><BlurText text="A little more human." delay={0.08} stagger={0.04} /></span>
            <span className="wf-headline-line">
              <BlurText text="One" delay={0.22} />{" "}
              {activeFace && (
                <BlurReveal inline delay={0.26} y={10} blur={8}>
                  <span className="wf-inline-wrap">
                    <span className="wf-sr-only" aria-hidden="true">avatar</span>
                    {(faceTagMounted || showFaceTag) && (
                      <span className="wf-face-tag" data-open={showFaceTag ? "true" : undefined} data-nosnippet="" aria-hidden="true">
                        <span key={activeFace.id} className="wf-face-tag-meta">
                          <span className="wf-face-tag-pack">{customFace ? "Seed" : getPackLabel(activeFace)}</span>
                          <span className="wf-face-tag-dot">·</span>
                          <span>{activeFace.name}</span>
                        </span>
                        <span className="wf-face-tag-sep" />
                        <span className="wf-face-tag-cta">
                          {customFace ? "Live preview" : reducedMotion ? "Click to swap" : "Click to toss"}
                        </span>
                      </span>
                    )}

                    <button
                      ref={faceBtnRef}
                      type="button"
                      className="wf-inline-face"
                      aria-label={
                        customFace
                          ? `Preview avatar generated for ${customFace.name}`
                          : reducedMotion
                            ? `Change inline avatar (${activeFace.name})`
                            : `Toss ${activeFace.name} avatar`
                      }
                      onPointerEnter={(e) => {
                        if (e.pointerType !== "mouse") return;
                        setFaceHovered(true);
                        setFaceTagMounted(true);
                        window.clearTimeout(faceTagDelayRef.current);
                        faceTagDelayRef.current = window.setTimeout(() => setFaceTagOpen(true), 160);
                        if (!reducedMotion) { springsRef.current?.set("rotate", 0); springsRef.current?.set("scale", 1.05); }
                      }}
                      onPointerMove={(e) => {
                        if (reducedMotion || e.pointerType !== "mouse") return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
                        const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
                        springsRef.current?.set("rotate", nx * 7.5);
                        springsRef.current?.set("x", nx * 2.5);
                        springsRef.current?.set("y", ny * 2);
                        springsRef.current?.set("scale", 1.05);
                      }}
                      onPointerLeave={resetFaceHover}
                      onPointerCancel={resetFaceHover}
                      onPointerDown={() => { if (!reducedMotion) springsRef.current?.set("scale", 0.96); }}
                      onPointerUp={() => { if (!reducedMotion) springsRef.current?.set("scale", faceHovered ? 1.05 : 1); }}
                      onFocus={(e) => {
                        if (!e.currentTarget.matches(":focus-visible")) return;
                        if (faceTagMounted) setFaceFocused(true);
                        else { setFaceTagMounted(true); window.requestAnimationFrame(() => setFaceFocused(true)); }
                      }}
                      onBlur={() => setFaceFocused(false)}
                      onClick={(e) => {
                        if (customFace) {
                          if (!reducedMotion && launchRef.current) launchRef.current(customFace, e.currentTarget);
                          return;
                        }
                        if (faces.length <= 1) return;
                        const tossed = !reducedMotion && Boolean(launchRef.current);
                        if (tossed) launchRef.current!(activeFace, e.currentTarget);
                        advanceFace(tossed);
                      }}
                    >
                      {!customFace && faceState.departing && (
                        <picture key={`out-${faceState.departing.id}`} className="wf-face-picture wf-face-picture-out">
                          <source media={REDUCED_MOTION_QUERY} srcSet={faceState.departing.still} />
                          <img src={faceState.departing.src} alt="" draggable={false} />
                        </picture>
                      )}
                      <picture key={activeFace.id} className="wf-face-picture" data-entrance={customFace ? "swap" : faceState.entrance}>
                        <source media={REDUCED_MOTION_QUERY} srcSet={activeFace.still} />
                        <img src={activeFace.src} alt={`${activeFace.name} (${customFace ? "Deterministic" : getPackLabel(activeFace)} animated SVG avatar)`} draggable={false} fetchPriority="high" />
                      </picture>
                    </button>
                  </span>
                </BlurReveal>
              )}{" "}
              <BlurText text="at a time." delay={0.32} stagger={0.04} />
            </span>
          </h1>

          <p className="wf-description">
            <BlurText text="Animated SVG avatars, generated from any name." delay={0.42} stagger={0.022} />
          </p>

          <BlurReveal delay={0.5} y={10} blur={8} className="wf-actions-wrap">
            <div ref={actionsImpactRef} className="wf-actions-impact">
              <nav ref={actionsRef} className="wf-actions" aria-label="Avatar package" data-hover={hoveredPill ?? undefined}>
                <div className="wf-primary-cta-wrap">
                  <CtaSprout
                    hovered={hoveredPill === "library"}
                    copiedAt={copiedAt}
                    reducedMotion={reducedMotion}
                  />
                  <IntentLink
                    className="wf-library-link"
                    href="/library"
                    data-collider-pill=""
                    onMouseEnter={() => setHoveredPill("library")}
                    onMouseLeave={() => setHoveredPill((c) => (c === "library" ? null : c))}
                  >
                    <span className="wf-pill-content">
                      <span>Explore Library</span>
                      <span className="wf-library-arrow" aria-hidden="true">→</span>
                    </span>
                  </IntentLink>
                </div>

                <InstallCommand packageName={packageName} onHoverChange={handleCommandHover} onCopied={handleCopied} />
              </nav>
            </div>
          </BlurReveal>

          {/* UX #1: Whisper-quiet inline deterministic seed input */}
          <BlurReveal delay={0.6} y={6} blur={5} className="wf-seed-wrap">
            <label className="wf-seed-field">
              <span className="wf-sr-only">Type any name to preview its deterministic avatar</span>
              <input
                type="text"
                className="wf-seed-input"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="Try any name…"
                maxLength={48}
                autoComplete="off"
                spellCheck={false}
              />
              {seedInput && (
                <button
                  type="button"
                  className="wf-seed-clear"
                  onClick={() => setSeedInput("")}
                  aria-label="Clear custom name"
                >
                  ×
                </button>
              )}
            </label>
          </BlurReveal>
        </div>
      </div>

      {/* Whisper-small Dessn-inspired bottom metadata margins */}
      <footer className="wf-hero-meta" aria-label="Library overview">
        <div className="wf-hero-meta-left">
          <SponsorSlot
            sponsor={titleSponsor}
            href="/sponsor/checkout/title"
            label="Supported by"
            placeholder="Your brand"
            hint="Become the Title Sponsor · $49 for 3 months"
            variant="compact"
          />
        </div>
        <div className="wf-hero-meta-right">
          <span>163 avatars</span>
          <span aria-hidden="true">·</span>
          <span>8 packs</span>
          <span aria-hidden="true">·</span>
          <span>MIT</span>
        </div>
      </footer>

      <PhysicsField pieces={pieces} pool={faces} launchRef={launchRef} colliderRef={actionsRef} onColliderImpact={handleColliderImpact} onEntranceComplete={noop} entranceDelayMs={380} />
      <PageCurl />
    </main>
  );
}
