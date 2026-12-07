import { PACKS } from "@/lib/avatar-packs";
import type { Sponsor } from "@/lib/title-sponsor";

export const titlePlacement = {
  id: "title",
  label: "Title Sponsor",
  price: "$49",
  term: "for 3 months",
} as const;
export const packPrice = "$9";

export const packPlacements = PACKS.map((pack) => ({
  ...pack,
  price: packPrice,
  term: "per month",
}));

export type SponsorPlacement = (typeof packPlacements)[number] | typeof titlePlacement;
export type SponsorPlacementId = SponsorPlacement["id"];

export const SPONSOR_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function findSponsorPlacement(id: unknown): SponsorPlacement | undefined {
  return id === titlePlacement.id ? titlePlacement : packPlacements.find((pack) => pack.id === id);
}

/** Validates and normalizes a sponsor website URL (optionally allowing schemeless hostnames). */
export function normalizeWebsiteUrl(
  raw: unknown,
  { requireScheme = false, requireDot = true }: { requireScheme?: boolean; requireDot?: boolean } = {}
): Sponsor["href"] | undefined {
  if (typeof raw !== "string") return undefined;
  const input = raw.trim();
  if (!input || /\s/.test(input)) return undefined;
  try {
    const url = new URL(requireScheme || input.includes("://") ? input : `https://${input}`);
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      (!requireDot || url.hostname.includes(".")) &&
      !url.username &&
      !url.password &&
      url.href.length <= 500
    ) {
      return url.href as Sponsor["href"];
    }
  } catch {
    return undefined;
  }
}
