import { revalidatePath, revalidateTag } from "next/cache";
import type { AvatarPack } from "@winkfold/avatars/core";
import { PACKS } from "@/lib/avatar-packs";
import { isManuallyBooked, sponsorPaymentMode } from "@/lib/sponsor-payments";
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

// Legacy pending records may still exist in bookings.json from before holds were removed.
export type LegacyPendingBooking = {
  id: string;
  state: "pending";
  logoPath?: string;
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

export type Booking = PaidBooking | LegacyPendingBooking;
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
  autoCancelStatus?: "cancelled" | "already_ended" | "failed" | "skipped";
  autoCancelError?: string;
  autoRefundStatus?: "refunded" | "already_refunded" | "not_found" | "failed" | "skipped";
  autoRefundIds?: string[];
  autoRefundPaymentIds?: string[];
  autoRefundError?: string;
  receivedAt: string;
};

export type SponsorLogoResult =
  | { status: "ok"; bytes: Buffer; contentType: string }
  | { status: "not_found" }
  | { status: "unavailable" };

export type PlacementAvailability = "open" | "booked" | "unknown";

export type PlacementAvailabilityState = {
  status: PlacementAvailability;
};

export type SponsorAvailabilityResult = {
  ok: boolean;
  states: Record<SponsorPlacementId, PlacementAvailabilityState>;
};

export const TITLE_SPONSOR_MONTHS = 3;
export const SUBSCRIPTION_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;
export const SPONSOR_BOOKINGS_TAG = "sponsor-bookings";

const branch = "sponsor-bookings";
const logoFilePattern = /^[a-f0-9-]{36}\.(png|jpg|webp)$/i;
const lastGoodBookingsByMode = new Map<string, Bookings>();

export function logoFileToPath(file: unknown): string | undefined {
  if (typeof file !== "string" || !logoFilePattern.test(file)) return undefined;
  return `logos/${file}`;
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
  const message = `Record unmatched sponsor payment for ${record.placement} (${record.dodoId})`;

  let sha: string | undefined;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await githubContents(path, {
      method: "PUT",
      body: JSON.stringify({
        message,
        content,
        branch,
        ...(sha ? { sha } : {}),
      }),
    });
    if (response.ok) {
      console.error("Recorded unmatched sponsor payment for reconciliation", {
        reason: record.reason,
        placement: record.placement,
        bookingId: record.bookingId,
        dodoId: record.dodoId,
        autoCancelStatus: record.autoCancelStatus,
        autoRefundStatus: record.autoRefundStatus,
      });
      return;
    }
    if ((response.status === 409 || response.status === 422) && attempt === 0) {
      const existing = await githubContents(path);
      if (existing.ok) {
        const file: { sha?: unknown } = await existing.json().catch(() => ({}));
        if (typeof file.sha === "string" && file.sha) {
          sha = file.sha;
          continue;
        }
      }
      console.error("Recorded unmatched sponsor payment for reconciliation (existing record kept)", {
        reason: record.reason,
        placement: record.placement,
        bookingId: record.bookingId,
        dodoId: record.dodoId,
        autoCancelStatus: record.autoCancelStatus,
        autoRefundStatus: record.autoRefundStatus,
      });
      return;
    }
    if (response.status === 409 || response.status === 422) {
      return;
    }
    throw new Error(`GitHub reconciliation record could not be written (${response.status})`);
  }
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
      states[id] = isBookingActive(booking, now) ? { status: "booked" } : { status: "open" };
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
