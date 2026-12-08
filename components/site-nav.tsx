"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTheme } from "next-themes";
import {
  formatStarCount,
  GITHUB_API_URL,
  GITHUB_REPO_URL,
  parseGitHubStarCount,
} from "@/lib/github";
import { useReducedMotion } from "@/lib/motion";
import "./site-nav.css";

const subscribe = () => () => {};
const STAR_CACHE_KEY = "winkfold:github-stars";
const STAR_CACHE_TTL_MS = 10 * 60 * 1000;

const NAV_ITEMS = [
  { href: "/library", label: "Library" },
  { href: "/docs", label: "Docs" },
  { href: "/sponsor", label: "Sponsor" },
] as const;

type SiteNavProps = {
  initialStars?: number | null;
};

function readCachedStars(): number | null {
  try {
    const raw = window.sessionStorage.getItem(STAR_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const count = Reflect.get(parsed, "count");
    const ts = Reflect.get(parsed, "ts");
    if (
      typeof count !== "number" ||
      !Number.isFinite(count) ||
      count < 0 ||
      typeof ts !== "number" ||
      Date.now() - ts > STAR_CACHE_TTL_MS
    ) {
      return null;
    }
    return Math.floor(count);
  } catch {
    return null;
  }
}

function writeCachedStars(count: number) {
  try {
    window.sessionStorage.setItem(
      STAR_CACHE_KEY,
      JSON.stringify({ count, ts: Date.now() })
    );
  } catch {
    // Ignore storage restrictions (e.g. private browsing).
  }
}

export default function SiteNav({ initialStars = null }: SiteNavProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const reducedMotion = useReducedMotion();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const cachedStars = useSyncExternalStore(subscribe, readCachedStars, () => null);
  const [fetchedStars, setFetchedStars] = useState<number | null>(null);
  const stars = initialStars ?? cachedStars ?? fetchedStars;

  const activePillRef = useRef<HTMLSpanElement>(null);
  const prevPillRectRef = useRef<{ left: number; width: number } | null>(null);
  const activeHref = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  )?.href;

  const isDark = mounted && resolvedTheme === "dark";
  const themeLabel = mounted
    ? isDark
      ? "Switch to light mode"
      : "Switch to dark mode"
    : "Toggle color theme";

  function handleToggleTheme() {
    setTheme(isDark ? "light" : "dark");
  }

  const handleThemeShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.key.toLowerCase() !== "d" ||
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    const target = event.target;
    if (
      (target instanceof HTMLElement && target.isContentEditable) ||
      (target instanceof Element && target.closest("input, textarea, select"))
    ) {
      return;
    }

    handleToggleTheme();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleThemeShortcut);
    return () => window.removeEventListener("keydown", handleThemeShortcut);
  }, []);

  // Client fallback when the server render couldn't fetch stars (e.g. before the
  // repo goes public or if a shared server IP hits GitHub's unauthenticated limit).
  useEffect(() => {
    if (initialStars !== null || cachedStars !== null) return;

    const controller = new AbortController();
    fetch(GITHUB_API_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: unknown) => {
        const count = parseGitHubStarCount(payload);
        if (count === null) return;
        writeCachedStars(count);
        setFetchedStars(count);
      })
      .catch(() => {
        // Repo may still be private or offline; keep graceful fallback label.
      });

    return () => controller.abort();
  }, [initialStars, cachedStars]);

  const formattedStars = stars !== null ? formatStarCount(stars) : null;
  const githubLabel =
    stars !== null
      ? `Star Winkfold on GitHub (${stars.toLocaleString("en-US")} ${stars === 1 ? "star" : "stars"})`
      : "Star Winkfold on GitHub";

  // FLIP-animate the active tab indicator between route tabs without framer-motion.
  useLayoutEffect(() => {
    const pill = activePillRef.current;
    if (!pill) {
      prevPillRectRef.current = null;
      return;
    }
    const rect = pill.getBoundingClientRect();
    const prev = prevPillRectRef.current;
    prevPillRectRef.current = { left: rect.left, width: rect.width };
    if (!prev || reducedMotion || rect.width <= 0) return;

    const dx = prev.left - rect.left;
    const sx = prev.width / rect.width;
    if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.01) return;

    pill.animate(
      [
        { transform: `translateX(${dx}px) scaleX(${sx})` },
        { transform: "translateX(0) scaleX(1)" },
      ],
      { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, [activeHref, reducedMotion]);

  return (
    <header
      className="wf-nav"
      data-home={isHome ? "true" : undefined}
    >
      <div className="wf-nav-inner">
        <div className="wf-nav-brand-area">
          <Link
            href="/"
            className="wf-nav-brand"
            aria-label="Winkfold home"
            aria-current={isHome ? "page" : undefined}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 40 40"
              aria-hidden="true"
              className="wf-nav-logo"
            >
              <g className="wf-nav-mark">
                <path
                  d="M3.8 10.4Q3.9 8.9 5.4 8.3L19.6 2.7Q21.1 2.1 22.7 2.7L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5L5 35.3Q1.7 36.8 2 33.3Z"
                  fill="#ffd46b"
                />
                <path
                  d="M21.5 2.5L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5Z"
                  fill="#ffac48"
                />
                <path
                  d="M3.8 10.4Q3.9 8.9 5.4 8.3L19.6 2.7Q21.1 2.1 22.7 2.7L36.3 7.8Q37.6 8.3 37.4 10L35.5 31.6Q35.3 33.8 33.2 33L19.4 28.5L5 35.3Q1.7 36.8 2 33.3ZM21.4 3.3L19.4 28.5"
                  fill="none"
                  stroke="#252324"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <g transform="rotate(8 11.4 18.9)">
                  <ellipse cx="11.4" cy="18.9" rx="2.6" ry="4.3" fill="#252324" />
                </g>
                <path
                  className="wf-nav-mark-wink"
                  d="M32.4 14.8Q33.2 15.6 32.3 16.5L28 19.2L31.7 20.8Q32.7 21.3 32.2 22.3Q31.9 22.9 30.9 22.8L24.7 21.2Q23.5 20.9 23.6 19.6Q23.7 18.7 24.5 18.1L30.9 14.6Q31.8 14.2 32.4 14.8Z"
                  fill="#252324"
                />
              </g>
            </svg>
            <span className="wf-nav-wordmark" aria-hidden="true">
              winkfold
            </span>
          </Link>
        </div>

        <nav className="wf-nav-links" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="wf-nav-tab"
                data-label={item.label}
                data-active={active ? "true" : undefined}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <span
                    ref={activePillRef}
                    className="wf-nav-tab-active"
                    aria-hidden="true"
                  />
                )}
                <span className="wf-nav-tab-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="wf-nav-actions">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="wf-nav-github"
            data-has-count={formattedStars !== null ? "true" : undefined}
            aria-label={githubLabel}
            title={githubLabel}
          >
            <svg
              className="wf-nav-github-mark"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            <span className="wf-nav-github-sep" aria-hidden="true" />
            <span className="wf-nav-github-meta" aria-hidden="true">
              <svg
                className="wf-nav-github-star"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinejoin="round"
              >
                <path d="M8 1.95 9.86 5.72l4.16.6-3.01 2.93.71 4.14L8 11.43l-3.72 1.96.71-4.14-3.01-2.93 4.16-.6L8 1.95Z" />
              </svg>
              <span
                className="wf-nav-github-value"
                data-placeholder={formattedStars === null ? "true" : undefined}
              >
                {formattedStars ?? "Star"}
              </span>
            </span>
          </a>

          <button
            type="button"
            className="wf-nav-theme"
            data-theme-mode={mounted ? (isDark ? "dark" : "light") : undefined}
            onClick={handleToggleTheme}
            aria-label={themeLabel}
            aria-pressed={mounted ? isDark : undefined}
            aria-keyshortcuts="D"
            title={`${themeLabel} (D)`}
          >
            {mounted ? (
              <span className="wf-nav-theme-icons" aria-hidden="true">
                <svg
                  className="wf-nav-theme-sun"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                >
                  <path d="M12 9c0 1.8-1.2 3.1-3 3.1-1.7 0-3.1-1.2-3.1-3S7.1 6 9 6c1.7 0 3 1.3 3 3Z" />
                  <path d="m9 2.1.1 1.4M9 14.6l-.1 1.3M2.1 9.1l1.3-.1M14.6 8.9l1.3.1M4.1 4.1l1 1m7.8 7.8 1 1m.1-9.8-1 1m-7.9 7.8-1 1" />
                </svg>
                <svg
                  className="wf-nav-theme-moon"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinejoin="round"
                >
                  <path d="M14.7 10.5c-1.1 3.3-4.1 5-7.2 4.1C4.3 13.7 2.7 10.5 3.7 7.5c.7-2.2 2.5-3.6 4.6-4-1 3.7 2 7.6 6.4 7Z" />
                </svg>
              </span>
            ) : (
              <span className="wf-nav-theme-dot" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
