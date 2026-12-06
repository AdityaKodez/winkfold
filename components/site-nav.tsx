"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import type { TitleSponsor } from "@/lib/title-sponsor";
import "./site-nav.css";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const subscribe = () => () => {};

const NAV_ITEMS = [
  { href: "/library", label: "Library" },
  { href: "/docs", label: "Docs" },
  { href: "/sponsor", label: "Sponsor" },
] as const;

export default function SiteNav({ titleSponsor }: { titleSponsor: TitleSponsor | null }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const reducedMotion = useReducedMotion();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const [scrolled, setScrolled] = useState(false);

  const isDark = mounted && resolvedTheme === "dark";
  const themeLabel = mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme";

  function isItemActive(href: (typeof NAV_ITEMS)[number]["href"]) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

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
      setScrolled(window.scrollY > 16);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className="wf-nav"
      data-home={isHome ? "true" : undefined}
      data-scrolled={scrolled && !isHome ? "true" : undefined}
    >
      <div className="wf-nav-inner" data-sponsored={titleSponsor ? "true" : undefined}>
        <div className="wf-nav-brand-area">
          <Link
            href="/"
            className="wf-nav-brand"
            aria-label="Winkfold home"
            aria-current={isHome ? "page" : undefined}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 201 40"
              preserveAspectRatio="xMinYMid slice"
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
              <g transform="translate(49 4)" fill="currentColor">
                <g transform="translate(3 1) skewX(-6)" fillRule="evenodd">
                  <path d="M0 10.2 6.1 9.6 8.3 21.9 13.1 10.2 17.6 9.8 20.5 21.7 24.6 9.7 30.6 9.7 23.3 26.8Q22.6 28.4 20.9 28.4H17.3L14.1 17.8 10.1 26.8Q9.4 28.4 7.4 28.4H3.9Z" />
                  <path
                    transform="translate(32)"
                    d="M0 10.3 5.9 9.6V28H0ZM-.5 5.1Q-.6 3.9.8 2.9L3.3 1.4Q4.9.5 6.1 1.8Q7.3 3.1 5.9 4.5L3.1 6.7Q1.7 7.7.4 6.7Q-.4 6.1-.5 5.1Z"
                  />
                  <path
                    transform="translate(41)"
                    d="M0 10.2 5.4 9.7 5.5 12.1Q7.8 9.2 11.6 9.2Q18.2 9.2 18.2 16.8V28H12.3V17.7Q12.3 14.1 9.6 14.1Q5.9 14.1 5.9 18.4V28H0Z"
                  />
                  <path
                    transform="translate(62)"
                    d="M0 2.1 6 .5V16.4L12.4 9.8H19.1L11.5 18.1 19.2 27.8Q16.7 28.6 15.1 28.5Q12.7 28.5 11.1 26.4L6 19.8V28H0Z"
                  />
                  <path
                    transform="translate(83)"
                    d="M2.6 28V14.7H-.3V10H2.6V8.6Q2.6 .2 11 .2Q13.8 .2 15.5 1.2L14.2 5.6Q13.2 5 11.8 5Q8.4 5 8.4 8.6V10H14L13 14.7H8.4V28Z"
                  />
                  <path
                    transform="translate(98)"
                    d="M9.7 9.2C15.6 9.2 19.1 12.9 19.1 18.4 19.1 24.3 15.2 28.6 9.2 28.6 3.3 28.6-.2 24.9-.2 19.4-.2 13.5 3.7 9.2 9.7 9.2ZM9.6 13.9C7.1 13.9 5.7 16.1 5.7 19.2 5.7 22.1 6.9 23.9 9.3 23.9 11.8 23.9 13.2 21.7 13.2 18.6 13.2 15.7 12 13.9 9.6 13.9Z"
                  />
                  <path transform="translate(120)" d="M0 2.1 6 .5V28H0Z" />
                  <path
                    transform="translate(129)"
                    d="M13.3 2.1 19.2 .5V28H13.7L13.5 25.9Q11.6 28.6 7.8 28.6C3 28.6 0 24.8 0 19.5 0 13.5 3.5 9.2 8.5 9.2Q11.5 9.2 13.3 11.2ZM9.8 14C7.4 14 5.9 16.1 5.9 19.2 5.9 22 7.2 23.8 9.5 23.8 12 23.8 13.5 21.7 13.5 18.6 13.5 15.9 12.1 14 9.8 14Z"
                  />
                </g>
              </g>
            </svg>
          </Link>
          {titleSponsor && (
            <a
              href={titleSponsor.href}
              className="wf-nav-title-sponsor"
              rel="sponsored"
              aria-label={`Sponsored by ${titleSponsor.name}`}
            >
              <Image src={titleSponsor.logo} alt="" width={96} height={21} />
              <span aria-hidden="true">Sponsored</span>
            </a>
          )}
        </div>

        <div className="wf-nav-cluster">
          <nav className="wf-nav-tray" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const active = isItemActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="wf-nav-tab"
                  data-label={item.label}
                  data-active={active ? "true" : undefined}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="wf-nav-tab-label">{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="wf-nav-tab-indicator"
                      className="wf-nav-tab-indicator"
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.24, ease: EASE_OUT }
                      }
                    />
                  )}
                </Link>
              );
            })}
          </nav>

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
            <span className="wf-nav-theme-card" aria-hidden="true">
              {mounted ? (
                <span className="wf-nav-theme-icons">
                  <svg
                    className="wf-nav-theme-sun"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  >
                    <path d="M12 9c0 1.8-1.2 3.1-3 3.1-1.7 0-3.1-1.2-3.1-3S7.1 6 9 6c1.7 0 3 1.3 3 3Z" />
                    <path
                      d="m9 2.1.1 1.4M9 14.6l-.1 1.3M2.1 9.1l1.3-.1M14.6 8.9l1.3.1M4.1 4.1l1 1m7.8 7.8 1 1m.1-9.8-1 1m-7.9 7.8-1 1"
                    />
                  </svg>
                  <svg
                    className="wf-nav-theme-moon"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  >
                    <path
                      d="M14.7 10.5c-1.1 3.3-4.1 5-7.2 4.1C4.3 13.7 2.7 10.5 3.7 7.5c.7-2.2 2.5-3.6 4.6-4-1 3.7 2 7.6 6.4 7Z"
                    />
                  </svg>
                </span>
              ) : (
                <span className="wf-nav-theme-dot" />
              )}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
