"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { BlurReveal, BlurText } from "./blur-text";
import InstallCommand from "./install-command";
import PhysicsField, { type LaunchFace } from "./physics-field";
import "./hero.css";

type Avatar = { id: string; pack?: string; name: string; src: string; still: string };

const motionQuery = "(prefers-reduced-motion: reduce)";
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const FACE_SPRING = { stiffness: 360, damping: 24, mass: 0.6 };
const IMPACT_SPRING = { stiffness: 520, damping: 24, mass: 0.5 };
const PACK_LABELS: Record<string, string> = {
  doodles: "Doodles",
  blocks: "Blocks",
  profiles: "Profiles"
};

function getPackLabel(avatar: Avatar): string {
  const key = avatar.pack ?? avatar.id.split("/")[0] ?? "";
  return PACK_LABELS[key] ?? (key ? key[0].toUpperCase() + key.slice(1) : "Avatar");
}

function subscribeReducedMotion(callback: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export default function Hero({ faces, pieces, packageDownload }: {
  faces: Avatar[];
  pieces: Avatar[];
  packageDownload: string;
}) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(motionQuery).matches,
    () => false
  );
  const launchRef = useRef<LaunchFace | null>(null);
  const actionsRef = useRef<HTMLElement>(null);
  const impactResetRef = useRef<number | undefined>(undefined);
  const [runawayId, setRunawayId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredPill, setHoveredPill] = useState<"library" | "command" | null>(null);
  const [faceHovered, setFaceHovered] = useState(false);
  const [faceFocused, setFaceFocused] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const activeFace = faces[activeIndex] ?? faces[0];
  const showFaceTag = faceHovered || faceFocused;
  const dismissDeskHint = useCallback(() => setHasPlayed(true), []);

  // Pick one live showcase avatar from each style for the eyebrow stack.
  const eyebrowFaces = useMemo(() => {
    const picked: Avatar[] = [];
    for (const pack of ["doodles", "blocks", "profiles"]) {
      const match = faces.find((item) => (item.pack ?? item.id.split("/")[0]) === pack);
      if (match) picked.push(match);
    }
    return picked.length === 3 ? picked : faces.slice(0, 3);
  }, [faces]);

  // Smooth pointer-tracking tilt & peel spring for the inline headline avatar.
  const faceRotateRaw = useMotionValue(-6);
  const faceXRaw = useMotionValue(0);
  const faceYRaw = useMotionValue(0);
  const faceScaleRaw = useMotionValue(1);
  const faceRotate = useSpring(faceRotateRaw, FACE_SPRING);
  const faceX = useSpring(faceXRaw, FACE_SPRING);
  const faceY = useSpring(faceYRaw, FACE_SPRING);
  const faceScale = useSpring(faceScaleRaw, FACE_SPRING);

  // Subtle 1–2.5px micro-dip when falling stickers bonk off the gooey CTA pill.
  const actionsDipRaw = useMotionValue(0);
  const actionsDip = useSpring(actionsDipRaw, IMPACT_SPRING);

  const handleColliderImpact = useCallback(
    (intensity: number) => {
      if (reducedMotion) return;
      actionsDipRaw.set(1.1 + intensity * 1.4);
      window.clearTimeout(impactResetRef.current);
      impactResetRef.current = window.setTimeout(() => {
        actionsDipRaw.set(0);
      }, 75);
    },
    [reducedMotion, actionsDipRaw]
  );

  useEffect(() => () => {
    window.clearTimeout(impactResetRef.current);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      faceRotateRaw.set(-6);
      faceXRaw.set(0);
      faceYRaw.set(0);
      faceScaleRaw.set(1);
      actionsDipRaw.set(0);
    }
  }, [reducedMotion, faceRotateRaw, faceXRaw, faceYRaw, faceScaleRaw, actionsDipRaw]);

  useEffect(() => {
    if (reducedMotion || showFaceTag || faces.length < 2) return;
    const timer = window.setTimeout(
      () => {
        setRunawayId(null);
        setActiveIndex((current) => (current + 1) % faces.length);
      },
      4000
    );
    return () => window.clearTimeout(timer);
  }, [activeIndex, reducedMotion, showFaceTag, faces.length]);

  useEffect(() => {
    if (faces.length < 2) return;
    const next = faces[(activeIndex + 1) % faces.length];
    const image = new window.Image();
    image.src = reducedMotion ? next.still : next.src;
  }, [faces, activeIndex, reducedMotion]);

  const gooGradH = `wf-goo-h-${uid}`;
  const gooEdgeTopH = `wf-goo-et-${uid}`;
  const gooEdgeBotH = `wf-goo-eb-${uid}`;
  const gooGradV = `wf-goo-v-${uid}`;

  return (
    <main className="wf-hero">
      <div className="wf-surface" aria-hidden="true">
        <div className="wf-dot-grid" />
        <div className="wf-corner-marks">
          <span className="wf-corner-mark" data-pos="tl" />
          <span className="wf-corner-mark" data-pos="tr" />
          <span className="wf-corner-mark" data-pos="bl" />
          <span className="wf-corner-mark" data-pos="br" />
        </div>
        <div className="wf-desk-shelf" />
      </div>

      <div className="wf-overlay">
        <div className="wf-center">
          {eyebrowFaces.length > 0 && (
            <BlurReveal delay={0.04} y={8} blur={6} className="wf-eyebrow-wrap">
              <Link href="/react" className="wf-eyebrow">
                <span className="wf-eyebrow-stack" aria-hidden="true">
                  {eyebrowFaces.map((avatar) => (
                    <span key={avatar.id} className="wf-eyebrow-avatar">
                      <picture>
                        <source media={motionQuery} srcSet={avatar.still} />
                        <img src={avatar.src} alt="" draggable={false} />
                      </picture>
                    </span>
                  ))}
                </span>
                <span className="wf-eyebrow-text">
                  <span className="wf-eyebrow-count">{faces.length} animated SVGs</span>
                  <span className="wf-eyebrow-sep" aria-hidden="true" />
                  <span className="wf-eyebrow-styles">3 styles</span>
                </span>
              </Link>
            </BlurReveal>
          )}

          <h1 className="wf-headline">
            <span className="wf-headline-line">
              <BlurText text="A little more human." delay={0.1} stagger={0.045} />
            </span>
            <span className="wf-headline-line">
              <BlurText text="One" delay={0.25} />{" "}
              {activeFace && (
                <BlurReveal inline delay={0.3} y={10} blur={8}>
                  <span className="wf-inline-wrap">
                    <AnimatePresence>
                      {showFaceTag && (
                        <motion.span
                          className="wf-face-tag"
                          aria-hidden="true"
                          initial={
                            reducedMotion
                              ? { opacity: 0, x: "-50%" }
                              : { opacity: 0, y: 4, x: "-50%", scale: 0.96 }
                          }
                          animate={
                            reducedMotion
                              ? { opacity: 1, x: "-50%" }
                              : { opacity: 1, y: 0, x: "-50%", scale: 1 }
                          }
                          exit={
                            reducedMotion
                              ? { opacity: 0, x: "-50%" }
                              : { opacity: 0, y: 3, x: "-50%", scale: 0.97 }
                          }
                          transition={{ duration: reducedMotion ? 0.12 : 0.16, ease: EASE_OUT }}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            <motion.span
                              key={activeFace.id}
                              className="wf-face-tag-meta"
                              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                              transition={{ duration: 0.14, ease: EASE_OUT }}
                            >
                              <span className="wf-face-tag-pack">{getPackLabel(activeFace)}</span>
                              <span className="wf-face-tag-dot">·</span>
                              <span>{activeFace.name}</span>
                            </motion.span>
                          </AnimatePresence>
                          <span className="wf-face-tag-sep" />
                          <span className="wf-face-tag-cta">
                            {reducedMotion ? "Click to swap" : "Click to toss"}
                          </span>
                        </motion.span>
                      )}
                    </AnimatePresence>

                    <motion.button
                      type="button"
                      className="wf-inline-face"
                      aria-label={
                        reducedMotion
                          ? `Change inline avatar (${activeFace.name})`
                          : `Toss ${activeFace.name} avatar`
                      }
                      style={
                        reducedMotion
                          ? { rotate: -6 }
                          : { rotate: faceRotate, x: faceX, y: faceY, scale: faceScale }
                      }
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse") {
                          setFaceHovered(true);
                          if (!reducedMotion) {
                            faceRotateRaw.set(0);
                            faceScaleRaw.set(1.06);
                          }
                        }
                      }}
                      onPointerMove={(event) => {
                        if (reducedMotion || event.pointerType !== "mouse") return;
                        const rect = event.currentTarget.getBoundingClientRect();
                        const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
                        const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
                        faceRotateRaw.set(nx * 7.5);
                        faceXRaw.set(nx * 2.5);
                        faceYRaw.set(ny * 2);
                        faceScaleRaw.set(1.06);
                      }}
                      onPointerLeave={() => {
                        setFaceHovered(false);
                        if (!reducedMotion) {
                          faceRotateRaw.set(-6);
                          faceXRaw.set(0);
                          faceYRaw.set(0);
                          faceScaleRaw.set(1);
                        }
                      }}
                      onPointerDown={() => {
                        if (!reducedMotion) faceScaleRaw.set(0.95);
                      }}
                      onPointerUp={() => {
                        if (!reducedMotion) faceScaleRaw.set(faceHovered ? 1.06 : 1);
                      }}
                      onFocus={(event) => {
                        if (event.currentTarget.matches(":focus-visible")) {
                          setFaceFocused(true);
                        }
                      }}
                      onBlur={() => setFaceFocused(false)}
                      onClick={(event) => {
                        if (faces.length > 1) {
                          if (!reducedMotion && launchRef.current) {
                            launchRef.current(activeFace, event.currentTarget);
                            setRunawayId(activeFace.id);
                          }
                          setActiveIndex((current) => (current + 1) % faces.length);
                        }
                      }}
                    >
                      <AnimatePresence mode="popLayout" initial={false} custom={runawayId}>
                        <motion.picture
                          key={activeFace.id}
                          className="wf-face-picture"
                          initial={
                            reducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: "10%", scale: 0.92, filter: "blur(4px)" }
                          }
                          animate={
                            reducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: "0%", scale: 1, filter: "blur(0px)" }
                          }
                          variants={{
                            leave: (departingId: string | null) =>
                              departingId === activeFace.id
                                ? { opacity: 0, transition: { duration: 0 } }
                                : reducedMotion
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: "-10%", scale: 0.92, filter: "blur(4px)" }
                          }}
                          exit="leave"
                          transition={{ duration: reducedMotion ? 0.14 : 0.24, ease: EASE_OUT }}
                        >
                          <source media={motionQuery} srcSet={activeFace.still} />
                          <img src={activeFace.src} alt="" draggable={false} />
                        </motion.picture>
                      </AnimatePresence>
                    </motion.button>
                  </span>
                </BlurReveal>
              )}{" "}
              <BlurText text="at a time." delay={0.35} stagger={0.045} />
            </span>
          </h1>

          <p className="wf-description">
            <BlurText
              text="Animated SVG avatars, generated from any name."
              delay={0.44}
              stagger={0.025}
            />
          </p>

          <BlurReveal delay={0.54} y={10} blur={8} className="wf-actions-wrap">
            <motion.div
              className="wf-actions-impact"
              style={reducedMotion ? undefined : { y: actionsDip }}
            >
              <nav
                ref={actionsRef}
                className="wf-actions"
                aria-label="Avatar package"
                data-hover={hoveredPill ?? undefined}
              >
                <Link
                  className="wf-library-link"
                  href="/react"
                  data-collider-pill=""
                  onMouseEnter={() => setHoveredPill("library")}
                  onMouseLeave={() => setHoveredPill((curr) => (curr === "library" ? null : curr))}
                >
                  <span className="wf-pill-content">
                    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <rect x="2.75" y="2.75" width="4.5" height="4.5" rx="1" />
                      <rect x="10.75" y="2.75" width="4.5" height="4.5" rx="1" />
                      <rect x="2.75" y="10.75" width="4.5" height="4.5" rx="1" />
                      <rect x="10.75" y="10.75" width="4.5" height="4.5" rx="1" />
                    </svg>
                    <span>React docs</span>
                  </span>
                </Link>

                <span className="wf-goo-bridge" aria-hidden="true">
                  {/* Horizontal analytic metaball bridge (desktop/tablet) */}
                  <svg
                    className="wf-goo-svg wf-goo-svg-h"
                    viewBox="0 0 32 44"
                    width="32"
                    height="44"
                  >
                    <defs>
                      <linearGradient id={gooGradH} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="28%" className="wf-goo-stop-left" />
                        <stop offset="72%" className="wf-goo-stop-right" />
                      </linearGradient>
                      <linearGradient id={gooEdgeTopH} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="28%" className="wf-goo-edge-top-left" />
                        <stop offset="72%" className="wf-goo-edge-top-right" />
                      </linearGradient>
                      <linearGradient id={gooEdgeBotH} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="28%" className="wf-goo-edge-bot-left" />
                        <stop offset="72%" className="wf-goo-edge-bot-right" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 2.98 5.88 A 19.14 19.14 0 0 0 29.02 5.88 L 29.02 38.12 A 19.14 19.14 0 0 0 2.98 38.12 Z"
                      fill={`url(#${gooGradH})`}
                    />
                    <path
                      d="M 2.98 5.88 A 19.14 19.14 0 0 0 29.02 5.88"
                      fill="none"
                      stroke={`url(#${gooEdgeTopH})`}
                      strokeWidth="1"
                    />
                    <path
                      d="M 29.02 38.12 A 19.14 19.14 0 0 0 2.98 38.12"
                      fill="none"
                      stroke={`url(#${gooEdgeBotH})`}
                      strokeWidth="1"
                    />
                  </svg>

                  {/* Vertical analytic metaball bridge (mobile stacked layout) */}
                  <svg
                    className="wf-goo-svg wf-goo-svg-v"
                    viewBox="0 0 44 28"
                    width="44"
                    height="28"
                  >
                    <defs>
                      <linearGradient id={gooGradV} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="28%" className="wf-goo-stop-left" />
                        <stop offset="72%" className="wf-goo-stop-right" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 6 1 A 15 15 0 0 1 6 27 L 38 27 A 15 15 0 0 1 38 1 Z"
                      fill={`url(#${gooGradV})`}
                    />
                  </svg>
                </span>

                <InstallCommand
                  path={packageDownload}
                  onHoverChange={(isHovering) =>
                    setHoveredPill(isHovering ? "command" : (curr) => (curr === "command" ? null : curr))
                  }
                />
              </nav>
            </motion.div>
          </BlurReveal>
        </div>
      </div>

      <PhysicsField
        pieces={pieces}
        pool={faces}
        launchRef={launchRef}
        colliderRef={actionsRef}
        onColliderImpact={handleColliderImpact}
        onFirstInteraction={dismissDeskHint}
        entranceDelayMs={380}
      />
      {faces.length > 0 && (
        <p className="wf-desk-hint" aria-hidden={hasPlayed || undefined}>
          Drag to scatter stickers
        </p>
      )}
    </main>
  );
}
