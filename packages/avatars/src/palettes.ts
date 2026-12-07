export const PALETTES = {
  sunny: ["#F2B562", "#EE774D", "#F4D35E", "#F7A072", "#E88D67", "#E6B89C"],
  vivid: ["#108DFB", "#743FE5", "#00D85A", "#FF6A00", "#FA167F", "#F5B700", "#00C2D1"],
  pastel: ["#FFD6A5", "#CAFFBF", "#9BF6FF", "#BDB2FF", "#FFC6FF", "#FDFFB6", "#FFADAD"],
  editorial: ["#E6CCB2", "#DDB892", "#B08968", "#A3B18A", "#93A8AC", "#D4A373", "#CB997E"],
  ocean: ["#0077B6", "#00B4D8", "#48CAE4", "#90E0EF", "#023E8A", "#2EC4B6"],
  candy: ["#FF5D8F", "#FF97B7", "#A06CD5", "#62B6CB", "#F9C74F", "#F9844A"],
  earth: ["#DDA15E", "#BC6C25", "#606C38", "#A3B18A", "#C9ADA7", "#9A8C98"],
  mono: ["#18181B", "#3F3F46", "#71717A", "#A1A1AA", "#D4D4D8", "#F4F4F5"],
  boring: ["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"],
} as const;

export type PaletteName = keyof typeof PALETTES;

export const PROFILE_SOFT_BACKDROPS = [
  "#F4EFE6",
  "#EAF1F7",
  "#F4ECF0",
  "#EAF3ED",
  "#F5EFE7",
  "#ECEEF6",
] as const;

// Precomputed sRGB -> linear lookup table for all 256 byte values.
const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
});

type PaletteCacheEntry = {
  snapshot: readonly string[];
  result: readonly string[] | undefined;
};

const paletteCache = new WeakMap<readonly string[], PaletteCacheEntry>();

function trimFast(raw: string): string {
  const len = raw.length;
  if (len === 0) return raw;
  const first = raw.charCodeAt(0);
  const last = raw.charCodeAt(len - 1);
  // Any ASCII control/space (<= 32) or non-ASCII (> 126, e.g. NBSP/BOM) falls back to full trim().
  return first <= 32 || first > 126 || last <= 32 || last > 126 ? raw.trim() : raw;
}

function hexNibble(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function parseHexInt(raw: string): number {
  const s = trimFast(raw);
  const slen = s.length;
  const start = slen > 0 && s.charCodeAt(0) === 35 ? 1 : 0;
  const hexLen = slen - start;
  if (hexLen === 6) {
    const r1 = hexNibble(s.charCodeAt(start));
    const r2 = hexNibble(s.charCodeAt(start + 1));
    const g1 = hexNibble(s.charCodeAt(start + 2));
    const g2 = hexNibble(s.charCodeAt(start + 3));
    const b1 = hexNibble(s.charCodeAt(start + 4));
    const b2 = hexNibble(s.charCodeAt(start + 5));
    if ((r1 | r2 | g1 | g2 | b1 | b2) < 0) return -1;
    return (r1 << 20) | (r2 << 16) | (g1 << 12) | (g2 << 8) | (b1 << 4) | b2;
  }
  if (hexLen === 3) {
    const r = hexNibble(s.charCodeAt(start));
    const g = hexNibble(s.charCodeAt(start + 1));
    const b = hexNibble(s.charCodeAt(start + 2));
    if ((r | g | b) < 0) return -1;
    return (r << 20) | (r << 16) | (g << 12) | (g << 8) | (b << 4) | b;
  }
  return -1;
}

export function normalizeColor(raw: string): string {
  const s = trimFast(raw);
  const slen = s.length;
  const start = slen > 0 && s.charCodeAt(0) === 35 ? 1 : 0;
  const hexLen = slen - start;
  if (hexLen === 6) {
    let allUpper = start === 1;
    for (let i = start; i < slen; i++) {
      const c = s.charCodeAt(i);
      if (hexNibble(c) < 0) return s;
      if (c >= 97) allUpper = false;
    }
    return allUpper ? s : `#${s.slice(start).toUpperCase()}`;
  }
  if (hexLen === 3) {
    const a = s.charCodeAt(start);
    const b = s.charCodeAt(start + 1);
    const c = s.charCodeAt(start + 2);
    if (hexNibble(a) < 0 || hexNibble(b) < 0 || hexNibble(c) < 0) return s;
    const h = s.slice(start).toUpperCase();
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return s;
}

export function parseHexRgb(color: string): [number, number, number] | null {
  const rgb = parseHexInt(color);
  return rgb < 0 ? null : [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
}

/** WCAG 2.1 relative luminance (0 = black, 1 = white). Returns null for non-hex CSS colors. */
export function relativeLuminance(color: string): number | null {
  const rgb = parseHexInt(color);
  if (rgb < 0) return null;
  return (
    0.2126 * SRGB_TO_LINEAR[(rgb >> 16) & 255] +
    0.7152 * SRGB_TO_LINEAR[(rgb >> 8) & 255] +
    0.0722 * SRGB_TO_LINEAR[rgb & 255]
  );
}

/** Picks a high-contrast ink color against the chosen avatar fill. */
export function pickContrastInk(
  bgColor: string,
  darkInk = "#22204F",
  lightInk = "#FAF9F5"
): string {
  const lum = relativeLuminance(bgColor);
  return lum !== null && lum < 0.22 ? lightInk : darkInk;
}

/** Creates a luminous pastel tint of a hex color for framed badge backdrops. */
export function tintColor(color: string, whiteRatio = 0.82): string {
  const rgb = parseHexInt(color);
  if (rgb < 0) {
    return `color-mix(in srgb, ${color} ${Math.round((1 - whiteRatio) * 100)}%, #ffffff)`;
  }
  const mix = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c * (1 - whiteRatio) + 255 * whiteRatio)))
      .toString(16)
      .padStart(2, "0");
  return `#${mix((rgb >> 16) & 255)}${mix((rgb >> 8) & 255)}${mix(rgb & 255)}`.toUpperCase();
}

export function resolvePalette(
  colors?: readonly string[] | PaletteName
): readonly string[] | undefined {
  if (!colors) return undefined;
  if (typeof colors === "string") return PALETTES[colors];
  const cached = paletteCache.get(colors);
  if (cached && cached.snapshot.length === colors.length) {
    let same = true;
    for (let i = 0; i < colors.length; i++) {
      if (cached.snapshot[i] !== colors[i]) {
        same = false;
        break;
      }
    }
    if (same) return cached.result;
  }
  const cleaned = colors.map(normalizeColor).filter(Boolean);
  const result = cleaned.length > 0 ? cleaned : undefined;
  paletteCache.set(colors, { snapshot: colors.slice(), result });
  return result;
}
