import { isSponsorActive, packSponsors, titleSponsor } from "@/lib/title-sponsor";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";

const productEnv: Partial<Record<SponsorPlacementId, string>> = {
  title: "DODO_SPONSOR_TITLE_PRODUCT_ID",
  doodles: "DODO_SPONSOR_DOODLES_PRODUCT_ID",
  blocks: "DODO_SPONSOR_BLOCKS_PRODUCT_ID",
  profiles: "DODO_SPONSOR_PROFILES_PRODUCT_ID",
  bloom: "DODO_SPONSOR_BLOOM_PRODUCT_ID",
  stamps: "DODO_SPONSOR_STAMPS_PRODUCT_ID",
  pixels: "DODO_SPONSOR_PIXELS_PRODUCT_ID",
  blots: "DODO_SPONSOR_BLOTS_PRODUCT_ID",
  bauhaus: "DODO_SPONSOR_BAUHAUS_PRODUCT_ID",
  planets: "DODO_SPONSOR_PLANETS_PRODUCT_ID",
  petals: "DODO_SPONSOR_PETALS_PRODUCT_ID",
  fruits: "DODO_SPONSOR_FRUITS_PRODUCT_ID",
};

export const sponsorSource = "winkfold-sponsor";

export function sponsorPaymentMode() {
  const mode = process.env.DODO_PAYMENTS_MODE;
  return mode === "live" || mode === "test" ? mode : undefined;
}

export function sponsorProductId(id: SponsorPlacementId) {
  const key = productEnv[id];
  if (!key) return undefined;
  const product = process.env[key]?.trim();
  return product && /^pdt_[a-zA-Z0-9]+$/.test(product) ? product : undefined;
}

export function isManuallyBooked(id: SponsorPlacementId) {
  return id === "title" ? isSponsorActive(titleSponsor) : isSponsorActive(packSponsors[id]);
}

export function sponsorSiteOrigin() {
  try {
    const url = new URL(process.env.SPONSOR_SITE_URL ?? "");
    if (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      return url.origin;
    }
  } catch {
    return undefined;
  }
}

export class DodoApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body = "") {
    super(`Dodo sponsor request failed (${status})`);
    this.name = "DodoApiError";
    this.status = status;
    this.body = body;
  }
}

export async function dodoRequest(
  path: string,
  init?: RequestInit & { allowNotFound?: boolean }
) {
  const mode = sponsorPaymentMode();
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  if (!mode || !apiKey) throw new Error("Dodo sponsor payments are missing configuration");

  const { allowNotFound, ...fetchInit } = init ?? {};
  const response = await fetch(`https://${mode}.dodopayments.com${path}`, {
    ...fetchInit,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });
  if (response.status === 404 && allowNotFound) return null;
  if (response.status === 204) return null;
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new DodoApiError(response.status, body.slice(0, 500));
  }
  return response.json();
}

export function isCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    const host = sponsorPaymentMode() === "test" ? "test.checkout.dodopayments.com" : "checkout.dodopayments.com";
    return url.origin === `https://${host}` && !url.username && !url.password;
  } catch {
    return false;
  }
}
