import type { AvatarPack, AvatarShape } from "@winkfold/avatars/core";
import { isLibraryPalette, type PaletteSelection } from "./library-palettes";

export interface LibrarySessionState {
  readonly rawName: string;
  readonly pack: AvatarPack;
  readonly shape: AvatarShape;
  readonly palette: PaletteSelection;
}

export const FALLBACK_NAME = "Maria Mitchell";
export const MAX_NAME_LENGTH = 64;
export const LIBRARY_SESSION_KEY = "winkfold:library:v1";
export const LIBRARY_PREFERENCES_COOKIE = "wf_library";

export const DEFAULT_SESSION: LibrarySessionState = {
  rawName: FALLBACK_NAME,
  pack: "blocks",
  shape: "auto",
  palette: "default",
};

export const isPack = (v: unknown): v is AvatarPack => v === "doodles" || v === "blocks" || v === "profiles" || v === "bloom" || v === "stamps" || v === "pixels" || v === "blots";
export const isShape = (v: unknown): v is AvatarShape => v === "auto" || v === "circle" || v === "squircle" || v === "square";
export const isPalette = (v: unknown): v is PaletteSelection => v === "default" || isLibraryPalette(v);

// The cookie is only a rendering hint. Never include a typed name, email or ID.
export function preferenceKey({ shape, palette, pack }: LibrarySessionState) {
  return `${shape}.${palette}.${pack}`;
}

export function readPreferences(value: string | undefined): LibrarySessionState {
  const [shape, palette, pack, extra] = value?.split(".") ?? [];
  if (extra !== undefined || !isShape(shape) || !isPalette(palette) || !isPack(pack)) return DEFAULT_SESSION;
  return { ...DEFAULT_SESSION, shape, palette, pack };
}

export function readLibraryQuery(params: Record<string, string | string[] | undefined>) {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const name = first(params.name);
  const pack = first(params.pack);
  const shape = first(params.shape);
  const palette = first(params.palette);
  return {
    ...(name !== undefined && { rawName: name.slice(0, MAX_NAME_LENGTH) }),
    ...(isPack(pack) && { pack }),
    ...(isShape(shape) && { shape }),
    ...(isPalette(palette) && { palette }),
  };
}
