import type { PaletteName } from "@winkfold/avatars/art";
import { PALETTES } from "./avatar-engine";

// Keep older palette names valid in saved sessions and existing links.
export const LIBRARY_PALETTES = {
  ...PALETTES,
  tonal: ["#7C3AED", "#42098A", "#6611D0", "#A486FD", "#C3B4FE", "#E5E0FE"],
  balanced: ["#7C3AED", "#819FFD", "#108FD2", "#CECB47", "#F280B1", "#F0C0FD"],
  vibrant: ["#7C3AED", "#23B1F2", "#189C81", "#D2CA0A", "#FD8547", "#FEBFDE"],
  cobalt: ["#EEC643", "#22579A", "#F7DF8A", "#6FA1DE", "#D49B1A", "#163B6E"],
  fig: ["#5E3545", "#3FC2C4", "#9A6276", "#8CE0DF", "#3E202C", "#1F9B9E"],
  berry: ["#B8125A", "#7088C0", "#E8689E", "#A9BAE2", "#830B3F", "#47619E"],
  emerald: ["#145443", "#E6BDB5", "#2B8069", "#F5DCD7", "#0D3B2F", "#CFA097"],
  cherry: ["#7A0C18", "#EBB3BB", "#B5283B", "#F6D5DA", "#520710", "#D98A97"],
  sage: ["#E2702B", "#93AE7C", "#F2A56E", "#C1D4AE", "#B84E16", "#557143"],
} as const;

export type LibraryPalette = keyof typeof LIBRARY_PALETTES;
export type PaletteSelection = "default" | LibraryPalette;

export function isLibraryPalette(value: unknown): value is LibraryPalette {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LIBRARY_PALETTES, value);
}

// Web-only presets use literal colors so copied code works with the published package.
export function paletteColors(palette: PaletteSelection): PaletteName | readonly string[] | undefined {
  if (palette === "default") return undefined;
  return palette in PALETTES ? palette as PaletteName : LIBRARY_PALETTES[palette];
}

export function paletteJsx(colors: ReturnType<typeof paletteColors>): string {
  if (!colors) return "";
  return typeof colors === "string" ? ` colors="${colors}"` : ` colors={${JSON.stringify(colors)}}`;
}
