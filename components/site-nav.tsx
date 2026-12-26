"use client";

import Link from "next/link";
import IntentLink from "@/components/intent-link";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { useTheme } from "next-themes";
import { formatStarCount, GITHUB_API_URL, GITHUB_REPO_URL, GITHUB_STAR_NUDGE_EVENT, parseGitHubStarCount } from "@/lib/github";
import type { IceAudioController } from "@/lib/ice-shatter";
import { useFlipIndicator, useReducedMotion } from "@/lib/motion";
import "./site-nav.css";

const subscribe = () => () => {};
const STAR_CACHE_KEY = "winkfold:github-stars";
const STAR_CACHE_TTL_MS = 10 * 60 * 1000;
const NAV_ITEMS = [
  { href: "/library", label: "Library" },
  { href: "/docs", label: "Docs" },
  { href: "/sponsor", label: "Sponsor" },
] as const;
const MOBILE_NAV_ITEMS = [
  { href: "/", label: "Home" },
  ...NAV_ITEMS,
] as const;

let starCacheInitialized = false;
let starCacheValue: number | null = null;
let starCacheExpiresAt = 0;

function readCachedStars(): number | null {
  const now = Date.now();
  if (starCacheInitialized && (starCacheValue === null || now <= starCacheExpiresAt)) {
    return starCacheValue;
  }
  starCacheInitialized = true;
  try {
    const raw = window.sessionStorage.getItem(STAR_CACHE_KEY);
    if (!raw) { starCacheValue = null; return null; }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) { starCacheValue = null; return null; }
    const count = Reflect.get(parsed, "count");
    const ts = Reflect.get(parsed, "ts");
    if (typeof count !== "number" || !Number.isFinite(count) || count < 0 || typeof ts !== "number" || now - ts > STAR_CACHE_TTL_MS) {
      starCacheValue = null;
      return null;
    }
    starCacheValue = Math.floor(count);
    starCacheExpiresAt = ts + STAR_CACHE_TTL_MS;
    return starCacheValue;
  } catch {
    starCacheValue = null;
    return null;
  }
}

function writeCachedStars(count: number) {
  const now = Date.now();
  starCacheInitialized = true;
  starCacheValue = count;
  starCacheExpiresAt = now + STAR_CACHE_TTL_MS;
  try {
    window.sessionStorage.setItem(STAR_CACHE_KEY, JSON.stringify({ count, ts: now }));
  } catch {}
}

function useGitHubStarsCount(initialStars: number | null) {
  const cachedStars = useSyncExternalStore(subscribe, readCachedStars, () => null);
  const [fetchedStars, setFetchedStars] = useState<number | null>(null);

  useEffect(() => {
    if (initialStars !== null || cachedStars !== null) return;
    const controller = new AbortController();
    fetch(GITHUB_API_URL, { headers: { Accept: "application/vnd.github+json" }, signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: unknown) => {
        const count = parseGitHubStarCount(payload);
        if (count === null) return;
        writeCachedStars(count);
        setFetchedStars(count);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [initialStars, cachedStars]);

  return initialStars ?? cachedStars ?? fetchedStars;
}

function useGitHubStarNudge(pathname: string, reducedMotion: boolean) {
  const [starHint, setStarHint] = useState<{ id: number; phase: "open" | "closing"; path: string } | null>(null);
  const [starPeek, setStarPeek] = useState(false);
  const [nudgeHit, setNudgeHit] = useState(false);
  const hintNonceRef = useRef(0);
  const hoveringGithubRef = useRef(false);
  const timersRef = useRef<{
    close?: number;
    remove?: number;
    hitOn?: number;
    hitOff?: number;
    peekOn?: number;
    peekOff?: number;
  }>({});

  const activeStarHint = starHint && starHint.path === pathname ? starHint : null;

  const clearHintTimers = () => {
    const t = timersRef.current;
    window.clearTimeout(t.close);
    window.clearTimeout(t.remove);
    window.clearTimeout(t.hitOn);
    window.clearTimeout(t.hitOff);
    window.clearTimeout(t.peekOn);
    window.clearTimeout(t.peekOff);
    timersRef.current = {};
  };

  const beginCloseHint = () => {
    window.clearTimeout(timersRef.current.close);
    window.clearTimeout(timersRef.current.remove);
    setStarHint((curr) => (curr ? { ...curr, phase: "closing" } : null));
    timersRef.current.remove = window.setTimeout(() => {
      setStarHint(null);
      setStarPeek(false);
      setNudgeHit(false);
    }, 200);
  };

  const scheduleCloseHint = (delayMs: number) => {
    window.clearTimeout(timersRef.current.close);
    timersRef.current.close = window.setTimeout(beginCloseHint, delayMs);
  };

  const handleStarNudge = useEffectEvent(() => {
    clearHintTimers();
    setNudgeHit(false);
    setStarPeek(false);
    const id = ++hintNonceRef.current;
    setStarHint({ id, phase: "open", path: pathname });
    if (!reducedMotion) {
      timersRef.current.hitOn = window.setTimeout(() => setNudgeHit(true), 320);
      timersRef.current.hitOff = window.setTimeout(() => setNudgeHit(false), 960);
      timersRef.current.peekOn = window.setTimeout(() => setStarPeek(true), 340);
      timersRef.current.peekOff = window.setTimeout(() => setStarPeek(false), 1950);
    }
    if (!hoveringGithubRef.current) scheduleCloseHint(4800);
  });

  useEffect(() => {
    window.addEventListener(GITHUB_STAR_NUDGE_EVENT, handleStarNudge);
    return () => {
      window.removeEventListener(GITHUB_STAR_NUDGE_EVENT, handleStarNudge);
      clearHintTimers();
    };
  }, []);

  return {
    activeStarHint,
    nudgeHit: nudgeHit && Boolean(activeStarHint),
    starPeek: starPeek && Boolean(activeStarHint),
    onMouseEnter: () => {
      hoveringGithubRef.current = true;
      window.clearTimeout(timersRef.current.close);
    },
    onMouseLeave: () => {
      hoveringGithubRef.current = false;
      if (activeStarHint?.phase === "open") scheduleCloseHint(1600);
    },
    onClick: () => {
      if (!activeStarHint) return;
      setStarPeek(false);
      setNudgeHit(false);
      beginCloseHint();
    },
  };
}

function GitHubStarControl({
  initialStars, pathname, reducedMotion,
}: {
  initialStars: number | null;
  pathname: string;
  reducedMotion: boolean;
}) {
  const stars = useGitHubStarsCount(initialStars);
  const { activeStarHint, nudgeHit, starPeek, onMouseEnter, onMouseLeave, onClick } = useGitHubStarNudge(pathname, reducedMotion);

  const formattedStars = stars !== null ? formatStarCount(stars) : null;
  const githubLabel = stars !== null
    ? `Star Winkfold on GitHub (${stars.toLocaleString("en-US")} ${stars === 1 ? "star" : "stars"})`
    : "Star Winkfold on GitHub";

  return (
    <div className="wf-nav-github-wrap">
      <a
        href={GITHUB_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="wf-nav-github"
        data-has-count={formattedStars !== null ? "true" : undefined}
        data-nudge-hit={nudgeHit ? "true" : undefined}
        data-star-peek={starPeek ? "true" : undefined}
        aria-label={githubLabel}
        title={githubLabel}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onClick={onClick}
      >
        <svg className="wf-nav-github-mark" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
        <span className="wf-nav-github-sep" aria-hidden="true" />
        <span className="wf-nav-github-star-group">
          <span className="wf-nav-github-star-wrap" aria-hidden="true">
            <svg className="wf-nav-github-sparks" viewBox="0 0 22 22" fill="none">
              <path d="M11 1.1V3.3" />
              <path d="M19.2 6.8L17.3 7.9" />
              <path d="M2.8 6.8L4.7 7.9" />
              <path d="M16.8 18.4L15.5 16.6" />
              <path d="M5.2 18.4L6.5 16.6" />
            </svg>
            <svg className="wf-nav-github-star" viewBox="0 0 16 16" fill="none">
              <path
                className="wf-nav-github-star-fill"
                d="M8 1.75c.3 0 .57.17.7.44l1.55 3.14 3.47.5c.63.09.88.87.43 1.31l-2.51 2.45.59 3.45c.11.63-.55 1.11-1.12.81L8 12.22l-3.11 1.63c-.57.3-1.23-.18-1.12-.81l.59-3.45L1.85 7.14c-.45-.44-.2-1.22.43-1.31l3.47-.5L7.3 2.19c.13-.27.4-.44.7-.44Z"
              />
              <path
                className="wf-nav-github-star-outline"
                d="M8 1.75c.3 0 .57.17.7.44l1.55 3.14 3.47.5c.63.09.88.87.43 1.31l-2.51 2.45.59 3.45c.11.63-.55 1.11-1.12.81L8 12.22l-3.11 1.63c-.57.3-1.23-.18-1.12-.81l.59-3.45L1.85 7.14c-.45-.44-.2-1.22.43-1.31l3.47-.5L7.3 2.19c.13-.27.4-.44.7-.44Z"
              />
            </svg>
          </span>
          <span
            className="wf-nav-github-value"
            data-placeholder={formattedStars === null ? "true" : undefined}
          >
            {formattedStars ?? "Star"}
          </span>
        </span>
      </a>

      {activeStarHint && (
        <span
          key={activeStarHint.id}
          className="wf-nav-star-hint"
          data-phase={activeStarHint.phase}
          aria-hidden="true"
        >
          <span className="wf-nav-star-hint-text">Like it? Leave a star</span>
          <svg className="wf-nav-star-hint-arrow" viewBox="0 0 50 40" fill="none">
            <path
              className="wf-nav-star-hint-shaft"
              d="M 3 28 C 20 29.5, 36.5 22, 38.5 5.5"
              pathLength={1}
            />
            <path
              className="wf-nav-star-hint-head wf-nav-star-hint-head-l"
              d="M 38.5 5.5 Q 35.5 8.8 32.5 11.8"
              pathLength={1}
            />
            <path
              className="wf-nav-star-hint-head wf-nav-star-hint-head-r"
              d="M 38.5 5.5 Q 41.2 9.0 43.8 12.2"
              pathLength={1}
            />
          </svg>
        </span>
      )}
    </div>
  );
}

// Matching cubic segments let the sun's right edge fold into the crescent.
const SUN = "M9 5.9C10.7 5.9 12.1 7.3 12.1 9C12.1 10.7 10.7 12.1 9 12.1C7.3 12.1 5.9 10.7 5.9 9C5.9 7.3 7.3 5.9 9 5.9Z";
const MOON = "M8.6 3C7.2 7.6 10.9 11.4 15 10.2C14.5 13.1 12 15.1 9 15.1C5.6 15.1 2.9 12.4 2.9 9C2.9 5.8 5.4 3.2 8.6 3Z";

function ThemeToggleButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const icon = useRef<SVGSVGElement>(null);
  const reducedMotion = useReducedMotion();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const isDark = mounted && resolvedTheme === "dark";
  const themeLabel = mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme";
  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
    if (icon.current && !reducedMotion) {
      const [disc, rays] = icon.current.querySelectorAll("path");
      const running = [...disc.getAnimations(), ...rays.getAnimations()];
      if (running.length) {
        running.forEach(animation => animation.reverse());
        return;
      }
      const direction = isDark ? "reverse" : "normal";
      // Theme changes disable CSS transitions across the page, including the navbar.
      if (CSS.supports("d", `path("${SUN}")`)) {
        disc.animate([{ d: `path("${SUN}")` }, { d: `path("${MOON}")` }],
          { duration: 310, direction, easing: "ease-in-out" });
      }
      rays.animate([
        { transform: "none", opacity: 1 },
        { transform: "rotate(-26deg) scale(.5)", opacity: 0, offset: 0.52 },
        { transform: "rotate(-26deg) scale(.5)", opacity: 0 },
      ], { duration: 310, direction, easing: "ease-in-out" });
    }
  };

  const handleThemeShortcut = useEffectEvent((e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== "d" || e.defaultPrevented || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = e.target;
    if ((target instanceof HTMLElement && target.isContentEditable) || (target instanceof Element && target.closest("input, textarea, select"))) return;
    toggleTheme();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleThemeShortcut);
    return () => window.removeEventListener("keydown", handleThemeShortcut);
  }, []);

  return (
    <button
      type="button"
      className="wf-nav-theme"
      data-theme-mode={mounted ? (isDark ? "dark" : "light") : undefined}
      onClick={toggleTheme}
      aria-label={themeLabel}
      aria-pressed={mounted ? isDark : undefined}
      aria-keyshortcuts="D"
      title={`${themeLabel} (D)`}
    >
      {mounted ? (
        <svg ref={icon} className="wf-nav-theme-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 18 18"
          fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <path d={isDark ? MOON : SUN} />
          <path opacity={isDark ? 0 : 1} style={{ transformOrigin: "9px 9px" }} d="m9 2.1.1 1.4M9 14.6l-.1 1.3M2.1 9.1l1.3-.1M14.6 8.9l1.3.1M4.1 4.1l1 1m7.8 7.8 1 1m.1-9.8-1 1m-7.9 7.8-1 1" />
        </svg>
      ) : (
        <span className="wf-nav-theme-dot" aria-hidden="true" />
      )}
    </button>
  );
}

const ICE_CHIP_FLECKS: readonly {
  readonly points: string;
  readonly fill: string;
  readonly x: number;
  readonly y: number;
  readonly rot: number;
  readonly stage: 1 | 2;
}[] = [
  { points: "9,10 13,7 12,13", fill: "#e6fbff", x: -14, y: -11, rot: -150, stage: 1 },
  { points: "30,9 35,11 31,15", fill: "#ffffff", x: 16, y: -9, rot: 165, stage: 1 },
  { points: "27,28 32,26 30,32", fill: "#a9ecff", x: 14, y: 12, rot: 125, stage: 1 },
  { points: "6,23 11,21 9,27", fill: "#ffffff", x: -19, y: 7, rot: -190, stage: 2 },
  { points: "19,4 24,2 22,8", fill: "#c2f6ff", x: 5, y: -18, rot: 145, stage: 2 },
];

function NavLogo({ isHome, reducedMotion, artwork }: { isHome: boolean; reducedMotion: boolean; artwork: React.ReactNode }) {
  const logoRef = useRef<SVGSVGElement>(null);
  const heartRef = useRef<SVGPathElement>(null);
  const sparkRef = useRef<SVGPathElement>(null);
  const audioRef = useRef<IceAudioController | null>(null);
  const logoHoveredRef = useRef(false);
  const animsRef = useRef<Animation[]>([]);
  const chipTimerRef = useRef<number | undefined>(undefined);
  const chipNonceRef = useRef(0);
  const fallbackCleanupRef = useRef<(() => void) | null>(null);

  const [crackStage, setCrackStage] = useState<0 | 1 | 2>(0);
  const [thawed, setThawed] = useState(false);
  const [chipBurst, setChipBurst] = useState<{ id: number; stage: 1 | 2 } | null>(null);

  const iceModuleRef = useRef<Promise<typeof import("@/lib/ice-shatter")> | null>(null);
  const loadIce = () => (iceModuleRef.current ??= import("@/lib/ice-shatter"));
  const getAudio = async () => {
    if (audioRef.current) return audioRef.current;
    const { IceAudioController } = await loadIce();
    return (audioRef.current ??= new IceAudioController());
  };

  const cancelActiveAnims = () => {
    for (const anim of animsRef.current) anim.cancel();
    animsRef.current = [];
  };

  useEffect(() => {
    return () => {
      window.clearTimeout(chipTimerRef.current);
      fallbackCleanupRef.current?.();
      fallbackCleanupRef.current = null;
      cancelActiveAnims();
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  const trackAnim = (anim: Animation | undefined) => {
    if (!anim) return;
    animsRef.current.push(anim);
    const remove = () => {
      const idx = animsRef.current.indexOf(anim);
      if (idx !== -1) animsRef.current.splice(idx, 1);
    };
    anim.onfinish = remove;
    anim.oncancel = remove;
  };

  const triggerJolt = (stage: 1 | 2) => {
    const jolt = logoRef.current?.querySelector(".wf-nav-jolt");
    if (reducedMotion || !jolt) return;
    cancelActiveAnims();
    const keyframes: Keyframe[] = stage === 1
      ? [
          { transform: "none" },
          { transform: "translate(-2.4px, 0.9px) rotate(-8deg) scale(0.95, 1.05)", offset: 0.22 },
          { transform: "translate(2.1px, -0.7px) rotate(6.5deg) scale(1.04, 0.96)", offset: 0.52 },
          { transform: "translate(-0.9px, 0.3px) rotate(-2.5deg) scale(0.99, 1.01)", offset: 0.78 },
          { transform: "none" },
        ]
      : [
          { transform: "none" },
          { transform: "translate(-3.6px, 1.3px) rotate(-13deg) scale(0.91, 1.08)", offset: 0.16 },
          { transform: "translate(3.4px, -1.1px) rotate(11.5deg) scale(1.07, 0.93)", offset: 0.38 },
          { transform: "translate(-2.4px, 0.7px) rotate(-7.5deg) scale(0.96, 1.04)", offset: 0.62 },
          { transform: "translate(1.2px, -0.4px) rotate(3.8deg) scale(1.02, 0.98)", offset: 0.82 },
          { transform: "none" },
        ];
    trackAnim(jolt.animate(keyframes, {
      duration: stage === 1 ? 260 : 320,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    }));
  };

  const triggerChips = (stage: 1 | 2) => {
    if (reducedMotion) return;
    window.clearTimeout(chipTimerRef.current);
    const id = ++chipNonceRef.current;
    setChipBurst({ id, stage });
    chipTimerRef.current = window.setTimeout(() => {
      setChipBurst((curr) => (curr?.id === id ? null : curr));
    }, 480);
  };

  const playJoyCelebration = (isInitialThaw: boolean) => {
    cancelActiveAnims();
    const logo = logoRef.current;
    const blush = logo?.querySelector(".wf-nav-blush");
    if (reducedMotion) {
      if (blush) {
        trackAnim(blush.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
          { duration: 650, easing: "ease-out" }
        ));
      }
      return;
    }

    const jolt = logo?.querySelector(".wf-nav-jolt");
    if (jolt) {
      const hopFrames: Keyframe[] = isInitialThaw
        ? [
            { transform: "none" },
            { transform: "translateY(2.8px) rotate(6deg) scale(1.13, 0.84)", offset: 0.14 },
            { transform: "translateY(-8.5px) rotate(-11deg) scale(0.95, 1.1)", offset: 0.42 },
            { transform: "translateY(1.8px) rotate(5deg) scale(1.08, 0.9)", offset: 0.66 },
            { transform: "translateY(-1.8px) rotate(-4deg) scale(0.98, 1.04)", offset: 0.83 },
            { transform: "none" },
          ]
        : [
            { transform: "none" },
            { transform: "translateY(2px) rotate(5deg) scale(1.09, 0.89)", offset: 0.18 },
            { transform: "translateY(-5.5px) rotate(-9deg) scale(0.97, 1.07)", offset: 0.48 },
            { transform: "translateY(1px) rotate(3deg) scale(1.04, 0.95)", offset: 0.75 },
            { transform: "none" },
          ];
      trackAnim(jolt.animate(hopFrames, {
        duration: isInitialThaw ? 640 : 480,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      }));
    }

    // Blink open briefly, then pop into a cheerful wink.
    const openEye = logo?.querySelector(".wf-nav-open-eye");
    const wink = logo?.querySelector(".wf-nav-mark-wink");
    if (openEye && wink) {
      const blinkMs = isInitialThaw ? 240 : 170;
      trackAnim(openEye.animate(
        [{ opacity: 1 }, { opacity: 1, offset: 0.99 }, { opacity: 0 }],
        { duration: blinkMs, easing: "steps(1, end)" }
      ));
      trackAnim(wink.animate(
        [
          { opacity: 0, transform: "scale(0.82)" },
          { opacity: 0, transform: "scale(0.82)", offset: 0.72 },
          { opacity: 1, transform: "scale(1.14, 0.86)", offset: 0.86 },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: blinkMs + 160, easing: "ease-out" }
      ));
    }

    if (blush) {
      trackAnim(blush.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.24 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }],
        { duration: isInitialThaw ? 860 : 660, easing: "ease-out" }
      ));
    }

    if (heartRef.current) {
      trackAnim(heartRef.current.animate(
        [
          { opacity: 0, transform: "translate(-7px, 10px) rotate(-20deg) scale(0.1)" },
          { opacity: 1, transform: "translate(0px, 0px) rotate(12deg) scale(1.18)", offset: 0.32 },
          { opacity: 1, transform: "translate(1.5px, -3.5px) rotate(6deg) scale(1)", offset: 0.66 },
          { opacity: 0, transform: "translate(4px, -10px) rotate(16deg) scale(0.5)" },
        ],
        { duration: 600, delay: isInitialThaw ? 140 : 60, easing: "ease-out" }
      ));
    }

    if (sparkRef.current) {
      trackAnim(sparkRef.current.animate(
        [
          { opacity: 0, transform: "translate(-7px, 10px) rotate(-20deg) scale(0.1)" },
          { opacity: 1, transform: "translate(0px, 0px) rotate(14deg) scale(1.15)", offset: 0.34 },
          { opacity: 1, transform: "translate(1.5px, -3px) rotate(6deg) scale(0.95)", offset: 0.68 },
          { opacity: 0, transform: "translate(3.5px, -9px) rotate(18deg) scale(0.45)" },
        ],
        { duration: 430, delay: isInitialThaw ? 230 : 130, easing: "ease-out" }
      ));
    }
  };

  const handleLogoClick = (event: ReactMouseEvent<SVGSVGElement>) => {
    if (!thawed) {
      event.preventDefault();
      event.stopPropagation();

      if (crackStage === 0) {
        setCrackStage(1);
        void getAudio().then((audio) => audio.playCrack(1));
        triggerJolt(1);
        triggerChips(1);
        return;
      }
      if (crackStage === 1) {
        setCrackStage(2);
        void getAudio().then((audio) => audio.playCrack(2));
        triggerJolt(2);
        triggerChips(2);
        return;
      }

      // Click 3: Shatter ice shell & free the golden mascot!
      window.clearTimeout(chipTimerRef.current);
      setChipBurst(null);
      setCrackStage(0);
      setThawed(true);
      void getAudio().then((audio) => audio.playShatter());

      if (!reducedMotion && logoRef.current) {
        const rect = logoRef.current.getBoundingClientRect();
        const detail = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          size: Math.max(rect.width, rect.height) || 27,
        };
        void loadIce().then(({ dispatchIceShatter, spawnFallbackIceShards }) => {
          const handledByPhysics = dispatchIceShatter(detail);
          if (!handledByPhysics) {
            fallbackCleanupRef.current?.();
            fallbackCleanupRef.current = spawnFallbackIceShards(detail);
          }
        });
      }

      playJoyCelebration(true);
      return;
    }

    // Already thawed: on homepage replay the happy celebration; elsewhere navigate home normally.
    if (isHome) {
      event.preventDefault();
      playJoyCelebration(false);
    }
  };

  const iceStageAttr = thawed ? "thawed" : crackStage > 0 ? String(crackStage) : undefined;

  return (
    <svg
      ref={logoRef}
      xmlns="http://www.w3.org/2000/svg" viewBox="-2 -1.4 42 42" aria-hidden="true" className="wf-nav-logo"
      data-ice-stage={iceStageAttr}
      onPointerEnter={(event) => {
        logoHoveredRef.current = true;
        if (event.pointerType !== "touch" && !thawed && crackStage === 0) {
          void getAudio().then((audio) => {
            if (logoHoveredRef.current) audio.playHoverFreeze();
          });
        }
      }}
      onPointerLeave={() => {
        logoHoveredRef.current = false;
        audioRef.current?.cancelUnstartedHoverFreeze();
      }}
      onClick={handleLogoClick}
    >
      {artwork}
      {chipBurst && (
        <g key={chipBurst.id} className="wf-nav-ice-chips" data-stage={chipBurst.stage}>
          {ICE_CHIP_FLECKS.filter((chip) => chip.stage <= chipBurst.stage).map((chip, idx) => {
            const boost = chipBurst.stage === 2 ? 1.35 : 1;
            return (
              <polygon
                key={idx}
                className="wf-nav-ice-chip"
                points={chip.points}
                fill={chip.fill}
                stroke="#3895dc"
                strokeWidth="0.7"
                strokeLinejoin="round"
                style={{
                  "--cx": `${(chip.x * boost).toFixed(1)}px`,
                  "--cy": `${(chip.y * boost).toFixed(1)}px`,
                  "--cr": `${Math.round(chip.rot * boost)}deg`,
                } as CSSProperties}
              />
            );
          })}
        </g>
      )}
      <path ref={heartRef} className="wf-nav-heart" fill="#ff637f" d="M44 6C41 4 35 0 36-5 37-10 42-10 44-6 47-10 52-9 52-5 53-1 48 4 44 6Z" />
      <path ref={sparkRef} className="wf-nav-spark" fill="#ffba24" d="M57 0Q58 5 62 6 58 7 57 12 56 7 52 6 56 5 57 0Z" />
    </svg>
  );
}

function NavLabel({ label, active, indicatorRef }: {
  label: string;
  active: boolean;
  indicatorRef?: React.Ref<HTMLSpanElement>;
}) {
  return (
    <span className="wf-nav-tab-label">
      <span className="wf-nav-tab-text">
        {label}
        <svg className="wf-nav-rays" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M2 6 3 1.5M6 8l5-5M8 12l4.5-1" />
        </svg>
      </span>
      {active && (
        <span ref={indicatorRef} className="wf-nav-underline" aria-hidden="true">
          <svg viewBox="0 0 48 7" preserveAspectRatio="none">
            <path fill="currentColor" d="M1 1.5C14 4.3 32 3.8 46.4.6c1.4-.3 1.9 1.2.6 1.9C35 8 12 8.5.6 3.2c-1.1-.5-.8-2 .4-1.7Z" />
          </svg>
        </span>
      )}
    </span>
  );
}

export default function SiteNav({ initialStars = null, logoArtwork }: { initialStars?: number | null; logoArtwork: React.ReactNode }) {
  const pathname = usePathname();
  // The production 404 also has no selected layout segment.
  const isHome = pathname === "/";
  const reducedMotion = useReducedMotion();
  const mobileMenuId = useId();
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const menuOpen = menuOpenPath === pathname;
  const closeMenu = () => setMenuOpenPath(null);
  const toggleMenu = () => setMenuOpenPath((curr) => (curr === pathname ? null : pathname));

  const activeHref = NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`) )?.href;
  const underlineRef = useFlipIndicator(activeHref, reducedMotion);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpenPath(null);
      menuToggleRef.current?.focus();
    };
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && !navRef.current?.contains(target)) setMenuOpenPath(null);
    };
    const desktopMedia = window.matchMedia("(min-width: 561px)");
    const handleMediaChange = (e: MediaQueryListEvent) => { if (e.matches) setMenuOpenPath(null); };
    document.documentElement.dataset.navMenuOpen = "true";
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    desktopMedia.addEventListener("change", handleMediaChange);
    return () => {
      delete document.documentElement.dataset.navMenuOpen;
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      desktopMedia.removeEventListener("change", handleMediaChange);
    };
  }, [menuOpen]);

  return (
    <header ref={navRef} className="wf-nav" data-home={isHome ? "true" : undefined} data-menu-open={menuOpen ? "true" : undefined}>
      <div className="wf-nav-inner">
        <div className="wf-nav-brand-area">
          <IntentLink href="/" className="wf-nav-brand" aria-label="Winkfold home" aria-current={isHome ? "page" : undefined} onClick={closeMenu}>
            <NavLogo isHome={isHome} reducedMotion={reducedMotion} artwork={logoArtwork} />
            <span className="wf-nav-wordmark" aria-hidden="true">winkfold</span>
          </IntentLink>
        </div>

        <nav className="wf-nav-links" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeHref === item.href;
            return (
              <IntentLink key={item.href} href={item.href} className="wf-nav-tab" data-label={item.label} data-active={active ? "true" : undefined} aria-current={active ? "page" : undefined}>
                <NavLabel label={item.label} active={active} indicatorRef={underlineRef} />
              </IntentLink>
            );
          })}
        </nav>

        <div className="wf-nav-actions">
          <GitHubStarControl initialStars={initialStars} pathname={pathname} reducedMotion={reducedMotion} />
          {!menuOpen && <ThemeToggleButton />}
          <button
            ref={menuToggleRef}
            type="button"
            className="wf-nav-menu-toggle"
            data-open={menuOpen ? "true" : undefined}
            onClick={toggleMenu}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls={mobileMenuId}
          >
            <span className="wf-nav-menu-icon" aria-hidden="true">
              <span className="wf-nav-menu-bar wf-nav-menu-bar-top" />
              <span className="wf-nav-menu-bar wf-nav-menu-bar-bottom" />
            </span>
          </button>
        </div>
      </div>

      <div
        id={mobileMenuId}
        className="wf-nav-mobile-panel"
        data-open={menuOpen ? "true" : undefined}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        onClick={(e) => {
          if (!(e.target instanceof Element && e.target.closest("a, button"))) closeMenu();
        }}
      >
        <nav className="wf-nav-mobile-links" aria-label="Mobile navigation">
          {MOBILE_NAV_ITEMS.map((item, idx) => {
            const active = item.href === "/" ? isHome : activeHref === item.href;
            return (
              <Link
                key={item.href}
                prefetch={menuOpen && !active ? null : false}
                href={item.href}
                className="wf-nav-mobile-link"
                style={{ "--i": idx } as CSSProperties}
                data-active={active ? "true" : undefined}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
              >
                {active && <span className="wf-nav-mobile-dot" aria-hidden="true" />}
                <span className="wf-nav-mobile-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        {menuOpen && <ThemeToggleButton />}
      </div>
    </header>
  );
}
