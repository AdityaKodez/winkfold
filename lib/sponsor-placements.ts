import { PACKS } from "@/lib/avatar-packs";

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

export function findSponsorPlacement(id: unknown): SponsorPlacement | undefined {
  return id === titlePlacement.id ? titlePlacement : packPlacements.find((pack) => pack.id === id);
}
