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
import { useReducedMotion } from "@/lib/motion";
import "./site-nav.css";

const subscribe = () => () => {};

const NAV_ITEMS = [
  { href: "/library", label: "Library" },
  { href: "/docs", label: "Docs" },
  { href: "/sponsor", label: "Sponsor" },
] as const;

export default function SiteNav() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const reducedMotion = useReducedMotion();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [scrolled, setScrolled] = useState(false);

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

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
      data-scrolled={scrolled && !isHome ? "true" : undefined}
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
