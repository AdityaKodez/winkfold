"use client";

import { useSyncExternalStore } from "react";
import { PALETTES, type AvatarPack, type AvatarShape, type PaletteName } from "@winkfold/avatars/core";

export type PaletteSelection = "default" | PaletteName;

export interface LibrarySessionState {
  readonly rawName: string;
  readonly pack: AvatarPack;
  readonly shape: AvatarShape;
  readonly palette: PaletteSelection;
}

export interface LibraryPlaygroundState {
  readonly rawName: string;
  readonly pack: AvatarPack;
}

export interface LibraryDisplayState {
  readonly shape: AvatarShape;
  readonly palette: PaletteSelection;
}

export const FALLBACK_NAME = "Maria Mitchell";
export const MAX_NAME_LENGTH = 64;
const LIBRARY_SESSION_KEY = "winkfold:library:v1";

export const DEFAULT_SESSION: LibrarySessionState = {
  rawName: FALLBACK_NAME,
  pack: "blocks",
  shape: "auto",
  palette: "default",
};

const DEFAULT_PLAYGROUND: LibraryPlaygroundState = {
  rawName: DEFAULT_SESSION.rawName,
  pack: DEFAULT_SESSION.pack,
};

const DEFAULT_DISPLAY: LibraryDisplayState = {
  shape: DEFAULT_SESSION.shape,
  palette: DEFAULT_SESSION.palette,
};

const sessionListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: LibrarySessionState = DEFAULT_SESSION;
let cachedPlayground: LibraryPlaygroundState = DEFAULT_PLAYGROUND;
let cachedDisplay: LibraryDisplayState = DEFAULT_DISPLAY;
let memoryFallback: LibrarySessionState | null = null;

export const isPack = (v: unknown): v is AvatarPack => v === "doodles" || v === "blocks" || v === "profiles" || v === "bloom" || v === "stamps" || v === "pixels";
export const isShape = (v: unknown): v is AvatarShape => v === "auto" || v === "circle" || v === "squircle" || v === "square";
export const isPalette = (v: unknown): v is PaletteSelection => v === "default" || (typeof v === "string" && Object.prototype.hasOwnProperty.call(PALETTES, v));

function syncDerivedSnapshots(state: LibrarySessionState) {
  if (cachedPlayground.rawName !== state.rawName || cachedPlayground.pack !== state.pack) {
    cachedPlayground =
      state.rawName === DEFAULT_PLAYGROUND.rawName && state.pack === DEFAULT_PLAYGROUND.pack
        ? DEFAULT_PLAYGROUND
        : { rawName: state.rawName, pack: state.pack };
  }
  if (cachedDisplay.shape !== state.shape || cachedDisplay.palette !== state.palette) {
    cachedDisplay =
      state.shape === DEFAULT_DISPLAY.shape && state.palette === DEFAULT_DISPLAY.palette
        ? DEFAULT_DISPLAY
        : { shape: state.shape, palette: state.palette };
  }
}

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

function getSession(): LibrarySessionState {
  if (typeof window === "undefined") return DEFAULT_SESSION;
  try {
    const raw = window.sessionStorage.getItem(LIBRARY_SESSION_KEY);
    if (raw === null) {
      cachedRaw = null;
      cachedState = memoryFallback ?? DEFAULT_SESSION;
      syncDerivedSnapshots(cachedState);
      return cachedState;
    }
    if (raw === cachedRaw) return cachedState;
    cachedRaw = raw;
    cachedState = sanitizeSession(JSON.parse(raw));
    memoryFallback = null;
    syncDerivedSnapshots(cachedState);
    return cachedState;
  } catch {
    const fallback = memoryFallback ?? DEFAULT_SESSION;
    syncDerivedSnapshots(fallback);
    return fallback;
  }
}

export function updateLibrarySession(patch: Partial<LibrarySessionState>) {
  const next = sanitizeSession({ ...getSession(), ...patch });
  try {
    if (next === DEFAULT_SESSION) {
      window.sessionStorage.removeItem(LIBRARY_SESSION_KEY);
      cachedRaw = null;
      cachedState = DEFAULT_SESSION;
    } else {
      const serialized = JSON.stringify(next);
      window.sessionStorage.setItem(LIBRARY_SESSION_KEY, serialized);
      cachedRaw = serialized;
      cachedState = next;
    }
    memoryFallback = null;
  } catch {
    memoryFallback = next;
    cachedState = next;
  }
  syncDerivedSnapshots(cachedState);
  for (const listener of sessionListeners) listener();
}

const subscribeSession = (listener: () => void) => {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
};

const getPlaygroundSnapshot = () => {
  getSession();
  return cachedPlayground;
};
const getServerPlaygroundSnapshot = () => DEFAULT_PLAYGROUND;

const getDisplaySnapshot = () => {
  getSession();
  return cachedDisplay;
};
const getServerDisplaySnapshot = () => DEFAULT_DISPLAY;

export function useLibraryPlaygroundSession(): LibraryPlaygroundState {
  return useSyncExternalStore(subscribeSession, getPlaygroundSnapshot, getServerPlaygroundSnapshot);
}

export function useLibraryDisplaySession(): LibraryDisplayState {
  return useSyncExternalStore(subscribeSession, getDisplaySnapshot, getServerDisplaySnapshot);
}
