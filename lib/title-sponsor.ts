import type { AvatarPack } from "@winkfold/avatars/core";

export type Sponsor = {
  name: string;
  href: `https://${string}`;
  /** Square icon or compact mark from public/, rendered alongside `name`. */
  logo?: `/${string}`;
  /** Optional short description shown as link title / tooltip. */
  tagline?: string;
};

export type TitleSponsor = Sponsor;

// Set this to the active Title Sponsor (3-month pass) and place any mark in public/.
export const titleSponsor: TitleSponsor | null = null;

// Add active monthly pack sponsors here once approved.
export const packSponsors: Partial<Record<AvatarPack, Sponsor>> = {};
