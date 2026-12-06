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

const HEX_SHORT = /^#?([0-9a-f]{3})$/i;
const HEX_LONG = /^#?([0-9a-f]{6})$/i;

export function normalizeColor(raw: string): string {
  const trimmed = raw.trim();
  const shortMatch = trimmed.match(HEX_SHORT);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const longMatch = trimmed.match(HEX_LONG);
  if (longMatch) {
    return `#${longMatch[1].toUpperCase()}`;
  }
  return trimmed;
}

export function parseHexRgb(color: string): [number, number, number] | null {
  const normalized = normalizeColor(color);
  const match = normalized.match(/^#([0-9A-F]{6})$/);
  if (!match) return null;
  const int = parseInt(match[1], 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function srgbChannelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance (0 = black, 1 = white). Returns null for non-hex CSS colors. */
export function relativeLuminance(color: string): number | null {
  const rgb = parseHexRgb(color);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

/** Picks a high-contrast ink color against the chosen avatar fill. */
export function pickContrastInk(
  bgColor: string,
  darkInk = "#22204F",
  lightInk = "#FAF9F5"
): string {
  const lum = relativeLuminance(bgColor);
  if (lum === null) return darkInk;
  return lum < 0.22 ? lightInk : darkInk;
}

/** Creates a luminous pastel tint of a hex color for framed badge backdrops. */
export function tintColor(color: string, whiteRatio = 0.82): string {
  const rgb = parseHexRgb(color);
  if (!rgb) {
    const pct = Math.round((1 - whiteRatio) * 100);
    return `color-mix(in srgb, ${color} ${pct}%, #ffffff)`;
  }
  const [r, g, b] = rgb;
  const mix = (c: number) => Math.round(c * (1 - whiteRatio) + 255 * whiteRatio);
  const toHex = (c: number) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0");
  return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`.toUpperCase();
}

export function resolvePalette(
  colors?: readonly string[] | PaletteName
): readonly string[] | undefined {
  if (!colors) return undefined;
  if (typeof colors === "string") {
    return PALETTES[colors];
  }
  const cleaned = colors.map((c) => normalizeColor(c)).filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
}
