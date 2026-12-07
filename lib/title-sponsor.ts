import type { AvatarPack } from "@winkfold/avatars/core";

export type Sponsor = {
  name: string;
  href: `https://${string}`;
  /** Square icon or compact mark from public/, rendered alongside `name`. */
  logo?: `/${string}`;
  /** One-line description shown on Docs/Library sponsor banners and tooltips. */
  tagline?: string;
  /** Optional ISO date (YYYY-MM-DD) when a fixed-term pass expires. */
  endsAt?: string;
};

export type TitleSponsor = Sponsor;

export function isSponsorActive(sponsor: Sponsor | null | undefined, now = Date.now()): sponsor is Sponsor {
  if (!sponsor) return false;
  if (!sponsor.endsAt) return true;
  const end = Date.parse(`${sponsor.endsAt}T23:59:59Z`);
  return Number.isNaN(end) || end > now;
}

// Set this to the active Title Sponsor (3-month pass) and place any mark in public/.
export const titleSponsor: TitleSponsor | null = null;

// Add active monthly pack sponsors here once approved.
export const packSponsors: Partial<Record<AvatarPack, Sponsor>> = {};
