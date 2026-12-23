export const stillBundle = `/art/field-still.json${process.env.WINKFOLD_ART_QUERY}`;
export const animatedBundle = `/art/field-animated.json${process.env.WINKFOLD_ART_QUERY}`;

export async function loadFieldArt(url: string, signal: AbortSignal): Promise<Record<string, string> | null> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const bundle = await response.json();
    return bundle && typeof bundle === "object" && !Array.isArray(bundle) ? bundle : null;
  } catch {
    // Individual SVGs remain available when a bundle fails or is cancelled.
    return null;
  }
}
