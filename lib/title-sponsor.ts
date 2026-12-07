import type { AvatarPack } from "@winkfold/avatars/core";

export type Sponsor = {
  name: string;
  href: `https://${string}` | `http://${string}`;
  /** Square icon or compact mark from public/ or /api/sponsor-logo/, rendered alongside `name`. */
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

// Optional manual overrides (take priority over auto-published Dodo bookings, e.g. to swap in an SVG logo).
export const titleSponsor: TitleSponsor | null = null;
export const packSponsors: Partial<Record<AvatarPack, Sponsor>> = {};

// Add a booking ID from `sponsor-bookings:bookings.json` here to hide an auto-published sponsor immediately.
export const hiddenBookingIds: readonly string[] = [];
