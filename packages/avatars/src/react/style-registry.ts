"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

const STYLE_ELEMENT_ID = "winkfold-avatar-styles";
const injectedKeys = new Set<string>();
let sharedStyleEl: HTMLStyleElement | null = null;

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
}

function getOrCreateStyleElement(): HTMLStyleElement | null {
  if (typeof document === "undefined") return null;
  if (sharedStyleEl && sharedStyleEl.isConnected) {
    return sharedStyleEl;
  }
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing && existing.tagName === "STYLE") {
    sharedStyleEl = existing as HTMLStyleElement;
    return sharedStyleEl;
  }
  const el = document.createElement("style");
  el.id = STYLE_ELEMENT_ID;
  el.setAttribute("data-wf-sheet", "true");
  document.head.appendChild(el);
  sharedStyleEl = el;
  return el;
}

export function ensureAvatarStyleRule(key: string, css: string): void {
  if (!css || typeof document === "undefined") return;
  if (injectedKeys.has(key)) return;
  const el = getOrCreateStyleElement();
  if (!el) return;
  injectedKeys.add(key);
  el.appendChild(document.createTextNode(css));
}

export function useDeduplicatedAvatarStyle(
  enabled: boolean,
  key: string,
  css: string
): void {
  useIsomorphicLayoutEffect(() => {
    if (!enabled || !css) return;
    ensureAvatarStyleRule(key, css);
  }, [enabled, key, css]);
}
