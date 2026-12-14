"use client";

import { createContext, useContext, useDeferredValue, useLayoutEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_SESSION, LIBRARY_PREFERENCES_COOKIE, LIBRARY_SESSION_KEY, MAX_NAME_LENGTH,
  isPack, isPalette, isShape, preferenceKey, type LibrarySessionState,
} from "./library-preferences";

export { DEFAULT_SESSION, FALLBACK_NAME, MAX_NAME_LENGTH } from "./library-preferences";
export const InitialLibrarySession = createContext(DEFAULT_SESSION);

const sessionListeners = new Set<() => void>();
let initialized = false;
let cachedState: LibrarySessionState = DEFAULT_SESSION;
let memoryFallback: LibrarySessionState | null = null;

function sanitizeSession(raw: unknown): LibrarySessionState {
  if (typeof raw !== "object" || raw === null) return DEFAULT_SESSION;
  const r = raw as Record<string, unknown>;
  const rawName = typeof r.rawName === "string" ? r.rawName.slice(0, MAX_NAME_LENGTH) : DEFAULT_SESSION.rawName;
  const pack = isPack(r.pack) ? r.pack : DEFAULT_SESSION.pack;
  const shape = isShape(r.shape) ? r.shape : DEFAULT_SESSION.shape;
  const palette = isPalette(r.palette) ? r.palette : DEFAULT_SESSION.palette;
  if (
    rawName === DEFAULT_SESSION.rawName &&
    pack === DEFAULT_SESSION.pack &&
    shape === DEFAULT_SESSION.shape &&
    palette === DEFAULT_SESSION.palette
  ) {
    return DEFAULT_SESSION;
  }
  return { rawName, pack, shape, palette };
}

export function getSession(): LibrarySessionState {
  if (typeof window === "undefined") return DEFAULT_SESSION;
  // All edits go through updateLibrarySession. React may read each subscriber's
  // snapshot several times during a single keystroke.
  if (initialized) return cachedState;
  try {
    const raw = window.sessionStorage.getItem(LIBRARY_SESSION_KEY);
    cachedState = memoryFallback ?? (raw === null ? DEFAULT_SESSION : sanitizeSession(JSON.parse(raw)));
  } catch {
    cachedState = memoryFallback ?? DEFAULT_SESSION;
  }
  initialized = true;
  return cachedState;
}

function savePreferences(state: LibrarySessionState) {
  const key = preferenceKey(state);
  const value = key === preferenceKey(DEFAULT_SESSION) ? "; Max-Age=0" : key;
  try {
    document.cookie = `${LIBRARY_PREFERENCES_COOKIE}=${value}; Path=/; SameSite=Lax`;
  } catch {
    // Cookies can be blocked independently of the tab's session storage.
  }
}

export function updateLibrarySession(patch: Partial<LibrarySessionState>) {
  const next = sanitizeSession({ ...getSession(), ...patch });
  try {
    if (next === DEFAULT_SESSION) {
      window.sessionStorage.removeItem(LIBRARY_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(LIBRARY_SESSION_KEY, JSON.stringify(next));
    }
    memoryFallback = null;
  } catch {
    memoryFallback = next;
  }
  if (patch.shape !== undefined || patch.palette !== undefined || patch.pack !== undefined) {
    savePreferences(next);
  }
  cachedState = next;
  for (const listener of sessionListeners) listener();
}

function refreshSession(event: StorageEvent | PageTransitionEvent) {
  if ("key" in event && event.key !== null && event.key !== LIBRARY_SESSION_KEY) return;
  if ("persisted" in event && !event.persisted) return;
  initialized = false;
  for (const listener of sessionListeners) listener();
}

const subscribeSession = (listener: () => void) => {
  if (!sessionListeners.size) {
    window.addEventListener("storage", refreshSession);
    window.addEventListener("pageshow", refreshSession);
  }
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
    if (!sessionListeners.size) {
      initialized = false;
      window.removeEventListener("storage", refreshSession);
      window.removeEventListener("pageshow", refreshSession);
    }
  };
};

export function useRestoreLibrarySession(initial: LibrarySessionState, query: Partial<LibrarySessionState>) {
  useLayoutEffect(() => {
    if (window.location.search && Object.keys(query).length) {
      updateLibrarySession(query);
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
    // Existing tabs may predate the cookie or have a different selection from another tab.
    const current = getSession();
    if (preferenceKey(current) !== preferenceKey(initial)) savePreferences(current);
  }, [initial, query]);
}

function usePreviewField<K extends keyof LibrarySessionState>(key: K) {
  const initial = useContext(InitialLibrarySession);
  const current = useSyncExternalStore(subscribeSession, () => getSession()[key], () => undefined);
  const preview = useDeferredValue(current);
  const value = current ?? initial[key];
  return { value, preview: preview ?? value };
}

export function useLibraryPlaygroundSession() {
  const initial = useContext(InitialLibrarySession);
  const name = usePreviewField("rawName");
  const pack = useSyncExternalStore(subscribeSession, () => getSession().pack, () => initial.pack);
  return { rawName: name.value, previewName: name.preview, pack };
}

export function useLibraryDisplaySession() {
  const shape = usePreviewField("shape");
  const palette = usePreviewField("palette");
  return { shape: shape.preview, palette: palette.preview, selectedShape: shape.value, selectedPalette: palette.value };
}
