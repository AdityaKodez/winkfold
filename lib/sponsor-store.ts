import { revalidatePath, revalidateTag } from "next/cache";
import type { AvatarPack } from "@winkfold/avatars/core";
import { PACKS } from "@/lib/avatar-packs";
import {
  dodoRequest,
  isCheckoutUrl,
  isManuallyBooked,
  sponsorPaymentMode,
} from "@/lib/sponsor-payments";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";
import {
  hiddenBookingIds,
  isSponsorActive,
  packSponsors as manualPackSponsors,
  titleSponsor as manualTitleSponsor,
  type Sponsor,
  type TitleSponsor,
} from "@/lib/title-sponsor";

export type SubscriptionStatus = "active" | "on_hold" | "past_due";

export type PendingBooking = {
  id: string;
  state: "pending";
  attempt: string;
  checkoutUrl: string;
  sessionId: string;
  createdAt?: number;
  expiresAt: number;
  logoPath?: string;
  logoSha256?: string;
  submissionHash?: string;
};

export type PaidBooking = {
  id: string;
  state: "paid" | "ended";
  dodoId: string;
  company: string;
  website: string;
  tagline: string;
  logoPath?: string;
  paidAt?: number;
  endsAt?: number;
  paidThroughAt?: number;
  subscriptionStatus?: SubscriptionStatus;
  holdStartedAt?: number;
  graceEndsAt?: number;
  lastEventAt?: number;
};

export type Booking = PendingBooking | PaidBooking;
type Bookings = Record<string, Booking | undefined>;

export type UnmatchedSponsorPayment = {
  reason: string;
  mode: "live" | "test";
  placement: SponsorPlacementId;
  bookingId: string;
  dodoId: string;
  checkoutSessionId?: string;
  eventType: string;
  eventStatus?: string;
  company: string;
  website: string;
  tagline: string;
  currentBookingId?: string;
  currentBookingState?: string;
  receivedAt: string;
};

export type SponsorLogoResult =
  | { status: "ok"; bytes: Buffer; contentType: string }
  | { status: "not_found" }
  | { status: "unavailable" };

export type PlacementAvailability = "open" | "held" | "booked" | "unknown";

export type PlacementAvailabilityState = {
  status: PlacementAvailability;
  heldUntil?: number;
  isCurrentHolder?: boolean;
  resumeUrl?: string;
  existingLogoUrl?: `/${string}`;
};

export type SponsorAvailabilityResult = {
  ok: boolean;
  states: Record<SponsorPlacementId, PlacementAvailabilityState>;
};

export const TITLE_SPONSOR_MONTHS = 3;
export const DODO_CHECKOUT_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const CHECKOUT_EXPIRY_BUFFER_MS = 5 * 60 * 1000;
export const SUBSCRIPTION_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;
export const SPONSOR_BOOKINGS_TAG = "sponsor-bookings";

const branch = "sponsor-bookings";
const logoFilePattern = /^[a-f0-9-]{36}\.(png|jpg|webp)$/i;
const lastGoodBookingsByMode = new Map<string, Bookings>();

export function attemptCookieName(placement: SponsorPlacementId): string {
  return `wf_sponsor_attempt_${placement}`;
}

export function addCalendarMonths(timestampMs: number, months: number): number {
  const start = new Date(timestampMs);
  const targetMonthIndex = start.getUTCMonth() + months;
  const year = start.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const month = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), daysInTargetMonth);
  return Date.UTC(
    year,
    month,
    day,
    start.getUTCHours(),
    start.getUTCMinutes(),
    start.getUTCSeconds(),
    start.getUTCMilliseconds()
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isBookingActive(booking: unknown, now = Date.now()): booking is PaidBooking {
  if (!isRecord(booking) || booking.state !== "paid") return false;
  if (booking.endsAt !== undefined) {
    return typeof booking.endsAt === "number" && Number.isFinite(booking.endsAt) && booking.endsAt > now;
  }
  if (booking.subscriptionStatus === "on_hold" || booking.subscriptionStatus === "past_due") {
    const graceActive =
      typeof booking.graceEndsAt === "number" &&
      Number.isFinite(booking.graceEndsAt) &&
      booking.graceEndsAt > now;
    const paidActive =
      typeof booking.paidThroughAt === "number" &&
      Number.isFinite(booking.paidThroughAt) &&
      booking.paidThroughAt + SUBSCRIPTION_GRACE_PERIOD_MS > now;
    return graceActive || paidActive;
  }
  if (booking.paidThroughAt !== undefined) {
    return (
      typeof booking.paidThroughAt === "number" &&
      Number.isFinite(booking.paidThroughAt) &&
      booking.paidThroughAt + SUBSCRIPTION_GRACE_PERIOD_MS > now
    );
  }
  if (booking.paidAt !== undefined) {
    return (
      typeof booking.paidAt === "number" &&
      Number.isFinite(booking.paidAt) &&
      addCalendarMonths(booking.paidAt, 1) + SUBSCRIPTION_GRACE_PERIOD_MS > now
    );
  }
  return false;
}

export function isBookingHeld(booking: unknown, now = Date.now()): booking is PendingBooking {
  return (
    isRecord(booking) &&
    booking.state === "pending" &&
    typeof booking.expiresAt === "number" &&
    Number.isFinite(booking.expiresAt) &&
    booking.expiresAt > now
  );
}

export type DodoCheckoutState =
  | "open_unpaid"
  | "terminated"
  | "expired_unpaid"
  | "in_progress_or_paid"
  | "unknown";

// Intent statuses where no money has been captured yet. The buyer can still finish
// or retry these, so they behave like an open checkout until the hold expires.
const RETRYABLE_INTENT_STATUSES = new Set([
  "requires_customer_action",
  "requires_merchant_action",
  "requires_payment_method",
  "requires_confirmation",
]);

export async function inspectDodoCheckoutSession(
  sessionId: string,
  holdExpiresAt: number,
  now: number
): Promise<DodoCheckoutState> {
  const status = await dodoRequest(`/checkouts/${encodeURIComponent(sessionId)}`, {
    allowNotFound: true,
  });
  if (!status) return "terminated";
  if (status.id !== sessionId) return "unknown";

  const paymentStatus = typeof status.payment_status === "string" ? status.payment_status : null;
  const paymentId = typeof status.payment_id === "string" ? status.payment_id : null;

  if (paymentStatus === "failed" || paymentStatus === "cancelled") return "terminated";

  if (paymentStatus == null && paymentId == null) {
    const dodoCreatedAt =
      typeof status.created_at === "string" ? Date.parse(status.created_at) : Number.NaN;
    const providerExpiresAt = Number.isFinite(dodoCreatedAt)
      ? dodoCreatedAt + DODO_CHECKOUT_LIFETIME_MS + CHECKOUT_EXPIRY_BUFFER_MS
      : 0;
    const effectiveExpiresAt = Math.max(holdExpiresAt, providerExpiresAt);
    return now >= effectiveExpiresAt ? "expired_unpaid" : "open_unpaid";
  }

  if (paymentStatus !== null && RETRYABLE_INTENT_STATUSES.has(paymentStatus)) {
    return now >= holdExpiresAt ? "expired_unpaid" : "open_unpaid";
  }

  return "in_progress_or_paid";
}

function bookingKey(id: SponsorPlacementId) {
  const mode = sponsorPaymentMode();
  if (!mode) throw new Error("Sponsor bookings require a payment mode");
  return `${mode}/${id}`;
}

function safeSponsorHref(value: unknown): Sponsor["href"] | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href as Sponsor["href"];
    }
  } catch {
    return undefined;
  }
}

function logoPathToUrl(logoPath: unknown): `/${string}` | undefined {
  if (typeof logoPath !== "string" || !logoPath.startsWith("logos/")) return undefined;
  const file = logoPath.slice("logos/".length);
  if (!logoFilePattern.test(file)) return undefined;
  return `/api/sponsor-logo/${file}`;
}

function bookingToSponsor(booking: unknown): Sponsor | undefined {
  try {
    if (!isRecord(booking)) return undefined;
    const id = typeof booking.id === "string" ? booking.id : "";
    if (!id || hiddenBookingIds.includes(id)) return undefined;
    const href = safeSponsorHref(booking.website);
    const name = typeof booking.company === "string" ? booking.company.trim() : "";
    if (!href || !name) return undefined;
    const tagline =
      typeof booking.tagline === "string" ? booking.tagline.trim() || undefined : undefined;
    const logo = logoPathToUrl(booking.logoPath);
    const endsAt =
      typeof booking.endsAt === "number" && Number.isFinite(booking.endsAt)
        ? new Date(booking.endsAt).toISOString().slice(0, 10)
        : undefined;
    return { name, href, logo, tagline, endsAt };
  } catch {
    return undefined;
  }
}

async function githubContents(path: string, init?: RequestInit & { revalidateSeconds?: number }) {
  const token = process.env.SPONSOR_GITHUB_TOKEN;
  if (!token) throw new Error("GitHub sponsor bookings are missing a token");
  const { revalidateSeconds, ...fetchInit } = init ?? {};
  const ref = fetchInit.method === "PUT" ? "" : `?ref=${branch}`;
  return fetch(`https://api.github.com/repos/AdityaKodez/winkfold/contents/${path}${ref}`, {
    ...fetchInit,
    ...(revalidateSeconds
      ? { next: { revalidate: revalidateSeconds, tags: [SPONSOR_BOOKINGS_TAG] } }
      : { cache: "no-store" as const }),
    signal: AbortSignal.timeout(6000),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
}

async function readBookings(options?: { revalidateSeconds?: number }) {
  const response = await githubContents("bookings.json", options);
  if (!response.ok) throw new Error(`GitHub sponsor records could not be read (${response.status})`);
  const file: { sha?: unknown; content?: unknown } = await response.json();
  if (typeof file.sha !== "string" || !file.sha || typeof file.content !== "string") {
    throw new Error("Invalid GitHub sponsor records");
  }
  const bookings: unknown = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  if (!isRecord(bookings)) {
    throw new Error("Invalid GitHub sponsor records");
  }
  const typedBookings = bookings as Bookings;
  const mode = sponsorPaymentMode();
  if (mode) {
    lastGoodBookingsByMode.set(mode, typedBookings);
  }
  return { bookings: typedBookings, sha: file.sha };
}

export async function readSponsorBooking(id: SponsorPlacementId) {
  const { bookings } = await readBookings();
  return bookings[bookingKey(id)];
}

export type UpdateSponsorBookingResult = {
  previous: Booking | undefined;
  booking: Booking | undefined;
  updated: boolean;
};

// Retry against the latest document so updates to separate placements are preserved.
export async function updateSponsorBooking(
  id: SponsorPlacementId,
  update: (current: Booking | undefined) => Booking | undefined
): Promise<UpdateSponsorBookingResult> {
  const key = bookingKey(id);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { bookings, sha } = await readBookings();
    const current = bookings[key];
    const next = update(current);
    if (!next || next === current) {
      return { previous: current, booking: current, updated: false };
    }

    const updatedBookings: Bookings = { ...bookings, [key]: next };
    const content = Buffer.from(JSON.stringify(updatedBookings, null, 2) + "\n").toString("base64");
    const response = await githubContents("bookings.json", {
      method: "PUT",
      body: JSON.stringify({ message: `Update sponsor booking for ${id}`, content, sha, branch }),
    });
    if (response.ok) {
      const mode = sponsorPaymentMode();
      if (mode) {
        lastGoodBookingsByMode.set(mode, updatedBookings);
      }
      return { previous: current, booking: next, updated: true };
    }
    if (response.status !== 409) {
      throw new Error(`GitHub sponsor record could not be written (${response.status})`);
    }
  }
  throw new Error("GitHub sponsor record changed during each write attempt");
}

export async function recordUnmatchedSponsorPayment(record: UnmatchedSponsorPayment): Promise<void> {
  const safeId = `${record.placement}-${record.dodoId}-${record.bookingId}`
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);
  const path = `reconciliation/${record.mode}/${safeId}.json`;
  const content = Buffer.from(JSON.stringify(record, null, 2) + "\n").toString("base64");
  const response = await githubContents(path, {
    method: "PUT",
    body: JSON.stringify({
      message: `Record unmatched sponsor payment for ${record.placement} (${record.dodoId})`,
      content,
      branch,
    }),
  });
  if (response.ok || response.status === 409 || response.status === 422) {
    console.error("Recorded unmatched sponsor payment for reconciliation", {
      reason: record.reason,
      placement: record.placement,
      bookingId: record.bookingId,
      dodoId: record.dodoId,
    });
    return;
  }
  throw new Error(`GitHub reconciliation record could not be written (${response.status})`);
}

export async function saveSponsorLogo(path: string, content: string): Promise<boolean> {
  const response = await githubContents(path, {
    method: "PUT",
    body: JSON.stringify({ message: "Store sponsor logo for review", content, branch }),
  });
  if (response.ok) return true;
  if (response.status !== 409 && response.status !== 422) {
    throw new Error(`GitHub sponsor logo could not be written (${response.status})`);
  }

  const existing = await githubContents(path, { method: "HEAD" });
  if (existing.ok) return true;
  throw new Error(`GitHub sponsor logo could not be checked (${existing.status})`);
}

export async function readSponsorLogoFile(file: string): Promise<SponsorLogoResult> {
  if (!logoFilePattern.test(file)) return { status: "not_found" };
  if (!process.env.SPONSOR_GITHUB_TOKEN) return { status: "unavailable" };
  try {
    const response = await githubContents(`logos/${file}`);
    if (response.status === 404) return { status: "not_found" };
    if (!response.ok) return { status: "unavailable" };
    const payload: { content?: unknown; encoding?: unknown } = await response.json();
    if (typeof payload.content !== "string" || payload.encoding !== "base64") {
      return { status: "unavailable" };
    }
    const ext = file.split(".").pop()?.toLowerCase();
    const contentType =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return {
      status: "ok",
      bytes: Buffer.from(payload.content, "base64"),
      contentType,
    };
  } catch (error) {
    console.error("Could not read sponsor logo from GitHub", error);
    return { status: "unavailable" };
  }
}

export function revalidateSponsorPages(placementId?: SponsorPlacementId) {
  revalidateTag(SPONSOR_BOOKINGS_TAG, { expire: 0 });
  revalidatePath("/");
  revalidatePath("/docs");
  revalidatePath("/library");
  revalidatePath("/sponsor");
  if (placementId) {
    revalidatePath(`/sponsor/checkout/${placementId}`);
  } else {
    revalidatePath("/sponsor/checkout/[placement]", "page");
  }
}

function resolveSponsorsFromBookings(
  bookings: Bookings,
  manualTitle: TitleSponsor | null,
  manualPacks: Partial<Record<AvatarPack, Sponsor>>,
  now: number
) {
  let resolvedTitle = manualTitle;
  const resolvedPacks: Partial<Record<AvatarPack, Sponsor>> = { ...manualPacks };

  if (!resolvedTitle) {
    try {
      const booking = bookings[bookingKey("title")];
      if (isBookingActive(booking, now)) {
        resolvedTitle = bookingToSponsor(booking) ?? null;
      }
    } catch {
      // Ignore a malformed title booking so other placements still render.
    }
  }

  for (const pack of PACKS) {
    if (resolvedPacks[pack.id]) continue;
    try {
      const booking = bookings[bookingKey(pack.id)];
      if (isBookingActive(booking, now)) {
        const mapped = bookingToSponsor(booking);
        if (mapped) resolvedPacks[pack.id] = mapped;
      }
    } catch {
      // Validate each pack record independently.
    }
  }

  return { titleSponsor: resolvedTitle, packSponsors: resolvedPacks };
}

export async function getLiveSponsors(): Promise<{
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}> {
  const now = Date.now();
  const manualTitle = isSponsorActive(manualTitleSponsor, now) ? manualTitleSponsor : null;
  const manualPacks: Partial<Record<AvatarPack, Sponsor>> = {};
  for (const pack of PACKS) {
    const manual = manualPackSponsors[pack.id];
    if (isSponsorActive(manual, now)) {
      manualPacks[pack.id] = manual;
    }
  }

  const mode = sponsorPaymentMode();
  if (!process.env.SPONSOR_GITHUB_TOKEN || !mode) {
    return { titleSponsor: manualTitle, packSponsors: manualPacks };
  }

  try {
    const { bookings } = await readBookings({ revalidateSeconds: 300 });
    return resolveSponsorsFromBookings(bookings, manualTitle, manualPacks, now);
  } catch (error) {
    console.error("Could not load live sponsors from GitHub", error);
    const cached = lastGoodBookingsByMode.get(mode);
    if (cached) {
      return resolveSponsorsFromBookings(cached, manualTitle, manualPacks, now);
    }
    return { titleSponsor: manualTitle, packSponsors: manualPacks };
  }
}

export async function getSponsorAvailability(
  placements: readonly SponsorPlacementId[],
  options?: {
    holderAttempts?: Partial<Record<SponsorPlacementId, string>>;
    fresh?: boolean;
  }
): Promise<SponsorAvailabilityResult> {
  const states = {} as Record<SponsorPlacementId, PlacementAvailabilityState>;
  for (const id of placements) {
    states[id] = isManuallyBooked(id) ? { status: "booked" } : { status: "open" };
  }

  const mode = sponsorPaymentMode();
  if (!process.env.SPONSOR_GITHUB_TOKEN || !mode) {
    return { ok: true, states };
  }

  try {
    const { bookings } = await readBookings(
      options?.fresh ? undefined : { revalidateSeconds: 300 }
    );
    const now = Date.now();
    for (const id of placements) {
      if (states[id].status === "booked") continue;
      const booking = bookings[bookingKey(id)];
      if (isBookingActive(booking, now)) {
        states[id] = { status: "booked" };
      } else if (isBookingHeld(booking, now)) {
        const holderAttempt = options?.holderAttempts?.[id];
        const isCurrentHolder =
          typeof holderAttempt === "string" && holderAttempt.length > 0 && booking.attempt === holderAttempt;
        const existingLogoUrl = isCurrentHolder ? logoPathToUrl(booking.logoPath) : undefined;
        states[id] = {
          status: "held",
          heldUntil: booking.expiresAt,
          isCurrentHolder,
          ...(isCurrentHolder && isCheckoutUrl(booking.checkoutUrl)
            ? { resumeUrl: booking.checkoutUrl }
            : {}),
          ...(existingLogoUrl ? { existingLogoUrl } : {}),
        };
      } else {
        states[id] = { status: "open" };
      }
    }
    return { ok: true, states };
  } catch (error) {
    console.error("Could not load sponsor placement availability", error);
    for (const id of placements) {
      if (states[id].status !== "booked") {
        states[id] = { status: "unknown" };
      }
    }
    return { ok: false, states };
  }
}

export function resetSponsorStoreCache() {
  lastGoodBookingsByMode.clear();
}
