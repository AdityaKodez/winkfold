"use client";

import IntentLink from "@/components/intent-link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { defaultHeroSlug } from "@/lib/hero-lineup";
import { createSpringSystem, REDUCED_MOTION_QUERY, useReducedMotion } from "@/lib/motion";
import type { TitleSponsor } from "@/lib/title-sponsor";
import { BlurReveal, BlurText } from "./blur-text";
import BridgeWalker from "./bridge-walker";
import InstallCommand from "./install-command";
import type { LaunchFace } from "./physics-field";
import { SponsorSlot } from "./sponsor-pill";
import snowLeft from "@/public/snow-left.webp";
import snowRight from "@/public/snow-right.webp";
import "./hero.css";

const PhysicsField = dynamic(() => import("./physics-field"));

type LineupEntry = readonly [pack: string, name: string, slug?: string];
function heroAvatar([pack, name, slug = defaultHeroSlug(name)]: LineupEntry) {
  return {
    id: `${pack}/${slug}`, pack, name,
    src: `/art/${pack}/animated/${slug}.svg${process.env.WINKFOLD_ART_QUERY}`,
    still: `/art/${pack}/still/${slug}.svg${process.env.WINKFOLD_ART_QUERY}`,
  };
}
type Avatar = ReturnType<typeof heroAvatar>;
const FACE_SPRING = { stiffness: 360, damping: 24, mass: 0.6 };
const IMPACT_SPRING = { stiffness: 520, damping: 24, mass: 0.5 };
const preloadedHeroUrls = new Set<string>();

const getPackLabel = ({ pack }: Avatar) => pack.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");

export default function Hero({ lineup, pieceIndices, packageName, titleSponsor }: {
  lineup: LineupEntry[]; pieceIndices: number[]; packageName: string; titleSponsor: TitleSponsor | null;
}) {
  const faces = useMemo(() => lineup.map(heroAvatar), [lineup]);
  const pieces = useMemo(() => pieceIndices.map((i) => faces[i]), [faces, pieceIndices]);
  const uid = useId().replace(/:/g, "");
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
  const [entranceComplete, setEntranceComplete] = useState(false);
  const finishEntrance = useCallback(() => setEntranceComplete(true), []);
  const handleCopied = useCallback(() => setCopiedAt(performance.now()), []);
  const [faceHovered, setFaceHovered] = useState(false);
  const [faceTagOpen, setFaceTagOpen] = useState(false);
  const [faceTagMounted, setFaceTagMounted] = useState(false);
  const [faceFocused, setFaceFocused] = useState(false);

  const activeFace = faces[faceState.index] ?? faces[0];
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
    if (reducedMotion || showFaceTag || faces.length < 2) return;
    const timer = window.setTimeout(() => advanceFace(false), 4000);
    return () => window.clearTimeout(timer);
  }, [faceState.index, reducedMotion, showFaceTag, faces.length, advanceFace]);

  useEffect(() => {
    if (faces.length < 2) return;
    const next = faces[(faceState.index + 1) % faces.length];
    const url = reducedMotion ? next.still : next.src;
    if (preloadedHeroUrls.has(url)) return;
    // Defer preloading the next avatar (shown after 4s) so it never competes with initial load.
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

  const gooGradH = `wf-goo-h-${uid}`, gooEdgeTopH = `wf-goo-et-${uid}`, gooEdgeBotH = `wf-goo-eb-${uid}`, gooGradV = `wf-goo-v-${uid}`;

  return (
    <main className="wf-hero">
      <div className="wf-surface" aria-hidden="true">
        <div className="wf-dot-grid" />
      </div>

      <div className="wf-overlay">
        <div className="wf-center">
          <BlurReveal delay={0.04} y={6} blur={5} className="wf-hero-sponsor">
            <SponsorSlot sponsor={titleSponsor} href="/sponsor/checkout/title" label="Supported by" placeholder="Your brand" hint="Become the Title Sponsor · $49 for 3 months" variant="hero" />
          </BlurReveal>

          <h1 className="wf-headline">
            <span className="wf-headline-line"><BlurText text="A little more human." delay={0.1} stagger={0.045} /></span>
            <span className="wf-headline-line">
              <BlurText text="One" delay={0.25} />{" "}
              {activeFace && (
                <BlurReveal inline delay={0.3} y={10} blur={8}>
                  <span className="wf-inline-wrap">
                    <span className="wf-sr-only" aria-hidden="true">avatar</span>
                    {(faceTagMounted || showFaceTag) && (
                      <span className="wf-face-tag" data-open={showFaceTag ? "true" : undefined} data-nosnippet="" aria-hidden="true">
                        <span key={activeFace.id} className="wf-face-tag-meta">
                          <span className="wf-face-tag-pack">{getPackLabel(activeFace)}</span>
                          <span className="wf-face-tag-dot">·</span>
                          <span>{activeFace.name}</span>
                        </span>
                        <span className="wf-face-tag-sep" />
                        <span className="wf-face-tag-cta">{reducedMotion ? "Click to swap" : "Click to toss"}</span>
                      </span>
                    )}

                    <button
                      ref={faceBtnRef}
                      type="button"
                      className="wf-inline-face"
                      aria-label={reducedMotion ? `Change inline avatar (${activeFace.name})` : `Toss ${activeFace.name} avatar`}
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
                        if (faces.length <= 1) return;
                        const tossed = !reducedMotion && Boolean(launchRef.current);
                        if (tossed) launchRef.current!(activeFace, e.currentTarget);
                        advanceFace(tossed);
                      }}
                    >
                      {faceState.departing && (
                        <picture key={`out-${faceState.departing.id}`} className="wf-face-picture wf-face-picture-out">
                          <source media={REDUCED_MOTION_QUERY} srcSet={faceState.departing.still} />
                          <img src={faceState.departing.src} alt="" draggable={false} />
                        </picture>
                      )}
                      <picture key={activeFace.id} className="wf-face-picture" data-entrance={faceState.entrance}>
                        <source media={REDUCED_MOTION_QUERY} srcSet={activeFace.still} />
                        <img src={activeFace.src} alt={`${activeFace.name} (${getPackLabel(activeFace)} animated SVG avatar)`} draggable={false} fetchPriority="high" />
                      </picture>
                    </button>
                  </span>
                </BlurReveal>
              )}{" "}
              <BlurText text="at a time." delay={0.35} stagger={0.045} />
            </span>
          </h1>

          <p className="wf-description">
            <BlurText text="Animated SVG avatars, generated from any name." delay={0.44} stagger={0.025} />
          </p>

          <BlurReveal delay={0.54} y={10} blur={8} className="wf-actions-wrap">
            <div ref={actionsImpactRef} className="wf-actions-impact">
              <nav ref={actionsRef} className="wf-actions" aria-label="Avatar package" data-hover={hoveredPill ?? undefined}>
                <IntentLink
                  className="wf-library-link"
                  href="/docs"
                  data-collider-pill=""
                  onMouseEnter={() => setHoveredPill("library")}
                  onMouseLeave={() => setHoveredPill((c) => (c === "library" ? null : c))}
                >
                  <span className="wf-pill-content">
                    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <rect x="2.75" y="2.75" width="4.5" height="4.5" rx="1" />
                      <rect x="10.75" y="2.75" width="4.5" height="4.5" rx="1" />
                      <rect x="2.75" y="10.75" width="4.5" height="4.5" rx="1" />
                      <rect x="10.75" y="10.75" width="4.5" height="4.5" rx="1" />
                    </svg>
                    <span>Docs</span>
                  </span>
                </IntentLink>

                <span className="wf-goo-bridge" aria-hidden="true">
                  <svg className="wf-goo-svg wf-goo-svg-h" viewBox="0 0 32 44" width="32" height="44">
                    <defs>
                      <linearGradient id={gooGradH} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="28%" className="wf-goo-stop-left" /><stop offset="72%" className="wf-goo-stop-right" /></linearGradient>
                      <linearGradient id={gooEdgeTopH} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="28%" className="wf-goo-edge-top-left" /><stop offset="72%" className="wf-goo-edge-top-right" /></linearGradient>
                      <linearGradient id={gooEdgeBotH} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="28%" className="wf-goo-edge-bot-left" /><stop offset="72%" className="wf-goo-edge-bot-right" /></linearGradient>
                    </defs>
                    <path d="M 2.98 5.88 A 19.14 19.14 0 0 0 29.02 5.88 L 29.02 38.12 A 19.14 19.14 0 0 0 2.98 38.12 Z" fill={`url(#${gooGradH})`} />
                    <path d="M 2.98 5.88 A 19.14 19.14 0 0 0 29.02 5.88" fill="none" stroke={`url(#${gooEdgeTopH})`} strokeWidth="1" />
                    <path d="M 29.02 38.12 A 19.14 19.14 0 0 0 2.98 38.12" fill="none" stroke={`url(#${gooEdgeBotH})`} strokeWidth="1" />
                  </svg>
                  <svg className="wf-goo-svg wf-goo-svg-v" viewBox="0 0 44 28" width="44" height="28">
                    <defs>
                      <linearGradient id={gooGradV} x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="28%" className="wf-goo-stop-left" /><stop offset="72%" className="wf-goo-stop-right" /></linearGradient>
                    </defs>
                    <path d="M 6 1 A 15 15 0 0 1 6 27 L 38 27 A 15 15 0 0 1 38 1 Z" fill={`url(#${gooGradV})`} />
                  </svg>
                </span>

                <InstallCommand packageName={packageName} onHoverChange={handleCommandHover} onCopied={handleCopied} />
              </nav>
              {(entranceComplete || reducedMotion) && (
                <BridgeWalker actionsRef={actionsRef} reducedMotion={reducedMotion} hovered={hoveredPill === "command"} copiedAt={copiedAt} />
              )}
            </div>
          </BlurReveal>
        </div>
      </div>

      <PhysicsField pieces={pieces} pool={faces} launchRef={launchRef} colliderRef={actionsRef} onColliderImpact={handleColliderImpact} onEntranceComplete={finishEntrance} entranceDelayMs={380} />
      {([["left", snowLeft], ["right", snowRight]] as const).map(([side, texture]) => (
        <div key={side} className="wf-snow" data-bank={side} data-texture={texture.src} aria-hidden="true" style={{ backgroundImage: `url("${texture.src}")` }}>
          <canvas />
        </div>
      ))}
    </main>
  );
}
