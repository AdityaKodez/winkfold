import { PALETTES, type PaletteName } from "@winkfold/avatars/core";

// Keep older palette names valid in saved sessions and existing links.
export const LIBRARY_PALETTES = {
  ...PALETTES,
  tonal: ["#7C3AED", "#42098A", "#6611D0", "#A486FD", "#C3B4FE", "#E5E0FE"],
  balanced: ["#7C3AED", "#819FFD", "#108FD2", "#CECB47", "#F280B1", "#F0C0FD"],
  vibrant: ["#7C3AED", "#23B1F2", "#189C81", "#D2CA0A", "#FD8547", "#FEBFDE"],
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

export function paletteExpression(palette: LibraryPalette) {
  const colors = paletteColors(palette);
  return typeof colors === "string" ? `PALETTES.${colors}` : JSON.stringify(colors);
}
