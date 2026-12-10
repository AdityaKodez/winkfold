"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  { href: "/playground", label: "Playground" },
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

function ThemeToggleButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const isDark = mounted && resolvedTheme === "dark";
  const themeLabel = mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme";
  const toggleTheme = () => setTheme(isDark ? "light" : "dark");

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
        <span className="wf-nav-theme-icons" aria-hidden="true">
          <svg className="wf-nav-theme-sun" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
            <path d="M12 9c0 1.8-1.2 3.1-3 3.1-1.7 0-3.1-1.2-3.1-3S7.1 6 9 6c1.7 0 3 1.3 3 3Z" />
            <path d="m9 2.1.1 1.4M9 14.6l-.1 1.3M2.1 9.1l1.3-.1M14.6 8.9l1.3.1M4.1 4.1l1 1m7.8 7.8 1 1m.1-9.8-1 1m-7.9 7.8-1 1" />
          </svg>
          <svg className="wf-nav-theme-moon" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round">
            <path d="M14.7 10.5c-1.1 3.3-4.1 5-7.2 4.1C4.3 13.7 2.7 10.5 3.7 7.5c.7-2.2 2.5-3.6 4.6-4-1 3.7 2 7.6 6.4 7Z" />
          </svg>
        </span>
      ) : (
        <span className="wf-nav-theme-dot" aria-hidden="true" />
      )}
    </button>
  );
}

export default function SiteNav({ initialStars = null }: { initialStars?: number | null }) {
  const pathname = usePathname();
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
  const activePillRef = useFlipIndicator(activeHref, reducedMotion);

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
    <header ref={navRef} className="wf-nav" data-home={isHome ? "true" : undefined} data-playground={pathname === "/playground" ? "true" : undefined} data-menu-open={menuOpen ? "true" : undefined}>
      <div className="wf-nav-inner">
        <div className="wf-nav-brand-area">
          <Link href="/" className="wf-nav-brand" aria-label="Winkfold home" aria-current={isHome ? "page" : undefined} onClick={closeMenu}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" aria-hidden="true" className="wf-nav-logo">
              <g className="wf-nav-mark">
                <path d="M3.8 10.4Q3.9 8.9 5.4 8.3L19.6 2.7Q21.1 2.1 22.7 2.7L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5L5 35.3Q1.7 36.8 2 33.3Z" fill="#ffd46b" />
                <path d="M21.5 2.5L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5Z" fill="#ffac48" />
                <path d="M3.8 10.4Q3.9 8.9 5.4 8.3L19.6 2.7Q21.1 2.1 22.7 2.7L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5L5 35.3Q1.7 36.8 2 33.3ZM21.4 3.3L19.4 28.5" fill="none" stroke="#252324" strokeWidth="2.5" strokeLinejoin="round" />
                <g transform="rotate(8 11.4 18.9)"><ellipse cx="11.4" cy="18.9" rx="2.6" ry="4.3" fill="#252324" /></g>
                <path className="wf-nav-mark-wink" d="M32.4 14.8Q33.2 15.6 32.3 16.5L28 19.2L31.7 20.8Q32.7 21.3 32.2 22.3Q31.9 22.9 30.9 22.8L24.7 21.2Q23.5 20.9 23.6 19.6Q23.7 18.7 24.5 18.1L30.9 14.6Q31.8 14.2 32.4 14.8Z" fill="#252324" />
              </g>
            </svg>
            <span className="wf-nav-wordmark" aria-hidden="true">winkfold</span>
          </Link>
        </div>

        <nav className="wf-nav-links" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeHref === item.href;
            return (
              <Link key={item.href} href={item.href} className="wf-nav-tab" data-label={item.label} data-active={active ? "true" : undefined} aria-current={active ? "page" : undefined}>
                {active && <span ref={activePillRef} className="wf-nav-tab-active" aria-hidden="true" />}
                <span className="wf-nav-tab-label">{item.label}</span>
              </Link>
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
                href={item.href}
                className="wf-nav-mobile-link"
                style={{ "--i": idx } as CSSProperties}
                data-active={active ? "true" : undefined}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
              >
                <span>{item.label}</span>
                {active && <span className="wf-nav-mobile-dot" aria-hidden="true" />}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
