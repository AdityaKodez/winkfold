"use client";

import Link from "next/link";
import IntentLink from "@/components/intent-link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useTheme } from "next-themes";
import { formatStarCount, GITHUB_API_URL, GITHUB_REPO_URL, GITHUB_STAR_NUDGE_EVENT, parseGitHubStarCount } from "@/lib/github";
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

const WINK_SHAPE = "M2 14C-.2 4.4 9.8 .9 13.1 9.1L14.1 13.1 15.3 8.3C17.1 1.4 24.5 1.9 25.5 8.8L26.1 12.8 27.9 7.5C30.1 1 39.8 3 38.1 12.6L34.8 28C32.8 37.5 23.3 38.3 19.7 30.5 15.5 38.7 6.8 37.3 5.2 28.7Z";

function NavLogo() {
  const iceId = useId();
  const crack = useRef<HTMLAudioElement | null>(null);

  function playCrack() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const sound = crack.current ??= new Audio("/sounds/ice-crack.mp3");
    if (!sound.paused) return;
    sound.volume = 0.35;
    void sound.play().catch((error) => {
      // A hover alone may not grant audio playback. Retry on the next entry.
      if (error.name === "NotAllowedError" || error.name === "AbortError") return;
      crack.current = null;
      console.warn("Could not play the ice crack", error);
    });
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" viewBox="-2 -1.4 42 42" aria-hidden="true" className="wf-nav-logo"
      onPointerEnter={(event) => { if (event.pointerType !== "touch") playCrack(); }}
      onPointerLeave={() => {
        // Cancel a slow first load without cutting off a crack already playing.
        if (crack.current?.currentTime === 0) crack.current.pause();
      }}
    >
      <defs>
        <linearGradient id={iceId} x1="0.35" y1="0" x2="0.65" y2="1">
          <stop stopColor="#f3feff" />
          <stop offset=".46" stopColor="#92e6ff" />
          <stop offset="1" stopColor="#559bfa" />
        </linearGradient>
      </defs>
      <g className="wf-nav-stack">
        <g stroke="#252324" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <g className="wf-nav-blep">
            <path d={WINK_SHAPE} fill="#ffac55" />
            <path d="m10 15 5 3-5 3m20-6-5 3 5 3" />
            <path d="M16 24v3a4 4 0 0 0 8 0v-3" fill="#ff8589" strokeWidth="2.4" />
            <path d="M13 24q7-1 14 0" />
          </g>
          <g className="wf-nav-snooze">
            <path d={WINK_SHAPE} fill="#ffe48b" />
            <path d="M9 18q3 2 6 0m10 0q3 2 6 0m-13 6q2 1 4 0" />
          </g>
        </g>
        <g className="wf-nav-mark">
          <g transform="rotate(-6 20 20)" strokeWidth="3.1" strokeLinejoin="round" strokeLinecap="round">
            <path className="wf-nav-gold" d={WINK_SHAPE} fill="#ffcf42" stroke="#ffcf42" />
            <g className="wf-nav-ice">
              <path d="M.5 10 5 4 11 4.5 14 11 17 4 22 2.5 26 6 27 11 30 4 36 3 40 9 35.5 30 29 37 23 36 19.7 31 15 36.5 9 36 4 30Z" fill={`url(#${iceId})`} stroke="#3895dc" strokeWidth="1.3" />
              <path fill="#fff" d="M.5 10 5 4 11 4.5 5 8 4 15ZM14 11 17 4 22 2.5 19 8ZM27 11 30 4 36 3 32 8Z" />
              <path fill="#54bcf7" d="M5 8 11 4.5 14 11ZM19 8 22 2.5 26 6 27 11ZM32 8 36 3 40 9 31 13Z" />
              <path fill="#397ede" d="M.5 10 8 26 4 30ZM4 30 15 36.5 9 36ZM19.7 31 29 37 23 36ZM40 9 35.5 30 31 27Z" />
              <path fill="#c2f6ff" d="M4 30 8 26 15 36.5ZM8 26 19.7 31 15 36.5ZM19.7 31 31 27 29 37ZM31 27 40 9 34 20Z" />
              <path fill="#fff" d="M2 14 9 19 6.5 21 12 26 4 21 6.5 19ZM35.5 30 30 25 34 23 33 16 36 24 32.5 25ZM27 11 21 14 23 16 17 20 21 16 19 14Z" />
            </g>
            <g transform="translate(13 18.6)">
              <ellipse rx="2.08" ry="3.5" fill="#252324" />
              <ellipse className="wf-nav-open-eye" cx="14" rx="2.08" ry="3.5" fill="#252324" />
              <path className="wf-nav-blush" d="M-5 4h2m20 0h2" stroke="#ff886d" />
              <path className="wf-nav-mark-wink" d="M16.8 -2.9 11.2 .35 16.5 2.35" fill="none" stroke="#252324" />
              <path d="M3.2 5.1C4.8 7.8 8.8 7.8 10.8 4.9" fill="none" stroke="#252324" />
            </g>
          </g>
          <path className="wf-nav-wink-rays" d="m33 0 1-5m4 8 5-5m-2 10 5-1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path className="wf-nav-ice-glint" fill="#fff" stroke="#67caff" strokeWidth=".8" d="M32 -7Q33 1 40 2 33 3 32 11 31 3 24 2 31 1 32 -7Z" />
        </g>
      </g>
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

export default function SiteNav({ initialStars = null }: { initialStars?: number | null }) {
  const pathname = usePathname();
  // The prerendered homepage can report /index while the browser is at /.
  const isHome = useSelectedLayoutSegment() === null;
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
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    desktopMedia.addEventListener("change", handleMediaChange);
    return () => {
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
            <NavLogo />
            <span className="wf-nav-wordmark" aria-hidden="true">
              {Array.from("winkfold", (letter, i) => (
                <span key={letter} style={{ "--i": i } as CSSProperties}>{letter}</span>
              ))}
            </span>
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
          <ThemeToggleButton />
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
      >
        <nav className="wf-nav-mobile-links" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item, idx) => {
            const active = activeHref === item.href;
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
                <NavLabel label={item.label} active={active} />
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
