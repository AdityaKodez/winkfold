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
  "#F4EFE6", "#EAF1F7", "#F4ECF0", "#EAF3ED", "#F5EFE7", "#ECEEF6",
] as const;

const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
});

const paletteCache = new WeakMap<readonly string[], { snapshot: readonly string[]; result: readonly string[] | undefined }>();

// Read shorthand, full and alpha hex without allocating a match or a substring.
// The alpha channel of #RGBA / #RRGGBBAA is validated but ignored here, so
// luminance and contrast use the RGB part. normalizeColor keeps the alpha.
function parseHexInt(raw: string): number {
  const value = raw.trim();
  const start = value.charCodeAt(0) === 35 ? 1 : 0;
  const length = value.length - start;
  const hasAlpha = start === 1 && (length === 4 || length === 8);
  if (length !== 3 && length !== 6 && !hasAlpha) return -1;
  const rgbLength = length === 4 ? 3 : length === 8 ? 6 : length;
  let rgb = 0;
  for (let i = start; i < value.length; i++) {
    const c = value.charCodeAt(i);
    const digit = c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1;
    if (digit < 0) return -1;
    if (i - start < rgbLength) rgb = rgbLength === 3 ? (rgb << 8) | (digit * 17) : (rgb << 4) | digit;
  }
  return rgb;
}

export function normalizeColor(raw: string): string {
  const value = raw.trim();
  // Alpha hex keeps its alpha channel instead of collapsing to opaque RGB.
  if (/^#(?:[0-9A-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{8})$/.test(value)) return value;
  const rgb = parseHexInt(value);
  return rgb < 0 ? value : "#" + rgb.toString(16).padStart(6, "0").toUpperCase();
}

export function parseHexRgb(color: string): [number, number, number] | null {
  const rgb = parseHexInt(color);
  return rgb < 0 ? null : [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
}

export function relativeLuminance(color: string): number | null {
  const rgb = parseHexInt(color);
  if (rgb < 0) return null;
  return 0.2126 * SRGB_TO_LINEAR[(rgb >> 16) & 255] + 0.7152 * SRGB_TO_LINEAR[(rgb >> 8) & 255] + 0.0722 * SRGB_TO_LINEAR[rgb & 255];
}

export function pickContrastInk(bgColor: string, darkInk = "#22204F", lightInk = "#FAF9F5"): string {
  const lum = relativeLuminance(bgColor);
  return lum !== null && lum < 0.22 ? lightInk : darkInk;
}

const STAMP_LUM_DARK = relativeLuminance("#141418") ?? 0.007;
const STAMP_LUM_LIGHT = relativeLuminance("#FAFAFA") ?? 0.956;

function contrastRatio(l1: number, l2: number): number {
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function pickStampInk(bgColor: string, darkInk = "#141418", lightInk = "#FAFAFA"): string {
  const bgLum = relativeLuminance(bgColor);
  if (bgLum === null) return darkInk;
  const crDark = contrastRatio(bgLum, STAMP_LUM_DARK);
  const crLight = contrastRatio(bgLum, STAMP_LUM_LIGHT);
  const best = Math.max(crDark, crLight);
  if (best >= 4.5) return crLight >= crDark ? lightInk : darkInk;
  const crBlack = contrastRatio(bgLum, 0);
  const crWhite = contrastRatio(bgLum, 1);
  return crWhite >= crBlack ? "#FFFFFF" : "#000000";
}

export function solveStampHalftone(bgColor: string): { shadeFill: string; peakAlpha: readonly [number, number, number] } {
  const rgb = parseHexRgb(bgColor);
  const bgLum = relativeLuminance(bgColor);
  if (!rgb || bgLum === null) return { shadeFill: "#100E18", peakAlpha: [0.08, 0.14, 0.22] };

  const cross = 0.065;
  const halfBand = 0.025;
  const dist = Math.abs(bgLum - cross);
  const taper = dist >= halfBand ? 1 : dist / halfBand;
  const useLift = bgLum < cross;
  const targetR = useLift ? 255 : 16;
  const targetG = useLift ? 255 : 14;
  const targetB = useLift ? 255 : 24;
  const [br, bg, bb] = rgb;

  const solveAlpha = (targetRatio: number): number => {
    const effRatio = 1 + (targetRatio - 1) * taper;
    if (effRatio <= 1.01) return 0;
    let lo = 0.03;
    let hi = 0.78;
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      const mr = Math.round(br * (1 - mid) + targetR * mid);
      const mg = Math.round(bg * (1 - mid) + targetG * mid);
      const mb = Math.round(bb * (1 - mid) + targetB * mid);
      const mLum = 0.2126 * SRGB_TO_LINEAR[mr] + 0.7152 * SRGB_TO_LINEAR[mg] + 0.0722 * SRGB_TO_LINEAR[mb];
      if (contrastRatio(bgLum, mLum) < effRatio) lo = mid;
      else hi = mid;
    }
    return Math.min(1, +((lo + hi) / 2).toFixed(3));
  };

  return {
    shadeFill: useLift ? "#FFFFFF" : "#100E18",
    peakAlpha: [solveAlpha(1.16), solveAlpha(1.28), solveAlpha(1.42)],
  };
}

export function tintColor(color: string, whiteRatio = 0.82): string {
  const rgb = parseHexInt(color);
  if (rgb < 0) return `color-mix(in srgb, ${color} ${Math.round((1 - whiteRatio) * 100)}%, #ffffff)`;
  const mix = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 - whiteRatio) + 255 * whiteRatio))).toString(16).padStart(2, "0");
  const value = color.trim();
  const alpha = value.length === 5 ? value[4].repeat(2) : value.length === 9 ? value.slice(7) : "";
  return `#${mix((rgb >> 16) & 255)}${mix((rgb >> 8) & 255)}${mix(rgb & 255)}${alpha}`.toUpperCase();
}

const silhouetteRims = new Map([
  ["#FA8815", "#D45113"], ["#C93420", "#942039"], ["#A61040", "#6C1136"],
  ["#689E44", "#356943"], ["#DD487A", "#A3235B"], ["#4486AB", "#285579"],
]);

function shadeRgb(rgb: readonly number[], factor: number): string {
  return "#" + rgb.map(c => Math.round(c * factor).toString(16).padStart(2, "0")).join("").toUpperCase();
}

// Custom and seasonal colors need their own edge ink. Lift very dark swatches.
export function silhouetteInk(color: string): string {
  const rgb = parseHexRgb(color);
  if (!rgb) return "#27233D";
  if ((relativeLuminance(color) ?? 0) < 0.16) return tintColor(color, 0.38);
  return shadeRgb(rgb, 0.64);
}

export function silhouetteRim(ink: string): string | undefined {
  const original = silhouetteRims.get(ink);
  if (original) return original;
  const rgb = parseHexRgb(ink);
  if (!rgb) return undefined;
  return (relativeLuminance(ink) ?? 0) < 0.02 ? tintColor(ink, 0.2) : shadeRgb(rgb, 0.64);
}

export function resolvePalette(colors?: readonly string[] | PaletteName): readonly string[] | undefined {
  if (!colors) return undefined;
  if (typeof colors === "string") return PALETTES[colors];
  const cached = paletteCache.get(colors);
  if (cached && cached.snapshot.length === colors.length && cached.snapshot.every((v, i) => v === colors[i])) {
    return cached.result;
  }
  const cleaned = colors.map(normalizeColor).filter(Boolean);
  const result = cleaned.length > 0 ? cleaned : undefined;
  paletteCache.set(colors, { snapshot: colors.slice(), result });
  return result;
}
