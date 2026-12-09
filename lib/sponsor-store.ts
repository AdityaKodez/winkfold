import { revalidatePath, revalidateTag } from "next/cache";
import type { AvatarPack } from "@winkfold/avatars/core";
import { PACKS } from "@/lib/avatar-packs";
import { LruCache } from "@/lib/lru-cache";
import { isManuallyBooked, sponsorPaymentMode } from "@/lib/sponsor-payments";
import { normalizeWebsiteUrl, type SponsorPlacementId } from "@/lib/sponsor-placements";
import { hiddenBookingIds, isSponsorActive, packSponsors as manualPackSponsors, titleSponsor as manualTitleSponsor, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";

export type SubscriptionStatus = "active" | "on_hold" | "past_due";
export type LegacyPendingBooking = { id: string; state: "pending"; logoPath?: string };
export type PaidBooking = {
  id: string; state: "paid" | "ended"; dodoId: string; company: string; website: string; tagline: string;
  logoPath?: string; paidAt?: number; endsAt?: number; paidThroughAt?: number;
  subscriptionStatus?: SubscriptionStatus; holdStartedAt?: number; graceEndsAt?: number; lastEventAt?: number;
};
export type Booking = PaidBooking | LegacyPendingBooking;
type Bookings = Record<string, Booking | undefined>;
export type LiveSponsors = { titleSponsor: TitleSponsor | null; packSponsors: Partial<Record<AvatarPack, Sponsor>> };
export type UnmatchedSponsorPayment = {
  reason: string; mode: "live" | "test"; placement: SponsorPlacementId; bookingId: string; dodoId: string;
  checkoutSessionId?: string; eventType: string; eventStatus?: string; company: string; website: string; tagline: string;
  currentBookingId?: string; currentBookingState?: string;
  autoCancelStatus?: "cancelled" | "already_ended" | "skipped" | "failed"; autoCancelError?: string;
  autoRefundStatus?: "refunded" | "already_refunded" | "not_found" | "skipped" | "failed";
  autoRefundIds?: string[]; autoRefundPaymentIds?: string[]; autoRefundError?: string; receivedAt: string;
};
export type SponsorLogoResult = { status: "ok"; bytes: Uint8Array<ArrayBuffer>; contentType: string } | { status: "not_found" } | { status: "unavailable" };
export type PlacementAvailability = "open" | "booked" | "unknown";
export type PlacementAvailabilityState = { status: PlacementAvailability };
export type SponsorAvailabilityResult = { ok: boolean; states: Record<SponsorPlacementId, PlacementAvailabilityState> };
export type UpdateSponsorBookingResult = { previous: Booking | undefined; booking: Booking | undefined; updated: boolean };

export const TITLE_SPONSOR_MONTHS = 3;
export const SUBSCRIPTION_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;
export const SPONSOR_BOOKINGS_TAG = "sponsor-bookings";

const branch = "sponsor-bookings";
const logoFilePattern = /^[a-f0-9-]{36}\.(png|jpg|webp)$/i;
const hiddenBookingIdSet = new Set(hiddenBookingIds);
const lastGoodBookingsByMode = new Map<string, Bookings>();
const inflightBookingsReads = new Map<string, Promise<{ bookings: Bookings; sha: string }>>();
const sponsorLogoCache = new LruCache<string, { bytes: Uint8Array<ArrayBuffer>; contentType: string }>(16);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export const logoFileToPath = (file: unknown): string | undefined =>
  typeof file === "string" && logoFilePattern.test(file) ? `logos/${file}` : undefined;

export function addCalendarMonths(timestampMs: number, months: number): number {
  const s = new Date(timestampMs);
  const idx = s.getUTCMonth() + months;
  const year = s.getUTCFullYear() + Math.floor(idx / 12);
  const month = ((idx % 12) + 12) % 12;
  const day = Math.min(s.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return Date.UTC(year, month, day, s.getUTCHours(), s.getUTCMinutes(), s.getUTCSeconds(), s.getUTCMilliseconds());
}

export function isBookingActive(booking: unknown, now = Date.now()): booking is PaidBooking {
  if (!isRecord(booking) || booking.state !== "paid") return false;
  if (booking.endsAt !== undefined) return isFiniteNum(booking.endsAt) && booking.endsAt > now;
  if (booking.subscriptionStatus === "on_hold" || booking.subscriptionStatus === "past_due") {
    return (isFiniteNum(booking.graceEndsAt) && booking.graceEndsAt > now) ||
      (isFiniteNum(booking.paidThroughAt) && booking.paidThroughAt + SUBSCRIPTION_GRACE_PERIOD_MS > now);
  }
  if (booking.paidThroughAt !== undefined) return isFiniteNum(booking.paidThroughAt) && booking.paidThroughAt + SUBSCRIPTION_GRACE_PERIOD_MS > now;
  if (booking.paidAt !== undefined) return isFiniteNum(booking.paidAt) && addCalendarMonths(booking.paidAt, 1) + SUBSCRIPTION_GRACE_PERIOD_MS > now;
  return false;
}

function bookingKey(id: SponsorPlacementId) {
  const mode = sponsorPaymentMode();
  if (!mode) throw new Error("Sponsor bookings require a payment mode");
  return `${mode}/${id}`;
}

function bookingToSponsor(booking: unknown): Sponsor | undefined {
  try {
    if (!isRecord(booking)) return undefined;
    const id = typeof booking.id === "string" ? booking.id : "";
    if (!id || hiddenBookingIdSet.has(id)) return undefined;
    const href = normalizeWebsiteUrl(booking.website, { requireScheme: true, requireDot: false });
    const name = typeof booking.company === "string" ? booking.company.trim() : "";
    if (!href || !name) return undefined;
    const tagline = typeof booking.tagline === "string" ? booking.tagline.trim() || undefined : undefined;
    const lp = typeof booking.logoPath === "string" && booking.logoPath.startsWith("logos/") ? booking.logoPath.slice(6) : "";
    const logo: `/${string}` | undefined = logoFilePattern.test(lp) ? `/api/sponsor-logo/${lp}` : undefined;
    const endsAt = isFiniteNum(booking.endsAt) ? new Date(booking.endsAt).toISOString().slice(0, 10) : undefined;
    return { name, href, logo, tagline, endsAt };
  } catch { return undefined; }
}

async function githubContents(path: string, init?: RequestInit & { revalidateSeconds?: number }) {
  const token = process.env.SPONSOR_GITHUB_TOKEN;
  if (!token) throw new Error("GitHub sponsor bookings are missing a token");
  const { revalidateSeconds, ...fetchInit } = init ?? {};
  return fetch(`https://api.github.com/repos/AdityaKodez/winkfold/contents/${path}${fetchInit.method === "PUT" ? "" : `?ref=${branch}`}`, {
    ...fetchInit,
    ...(revalidateSeconds ? { next: { revalidate: revalidateSeconds, tags: [SPONSOR_BOOKINGS_TAG] } } : { cache: "no-store" as const }),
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
  const coalesceKey = options?.revalidateSeconds ? `r:${options.revalidateSeconds}` : null;
  if (coalesceKey) {
    const existing = inflightBookingsReads.get(coalesceKey);
    if (existing) return existing;
  }
  let pending!: Promise<{ bookings: Bookings; sha: string }>;
  pending = (async () => {
    try {
      const res = await githubContents("bookings.json", options);
      if (!res.ok) throw new Error(`GitHub sponsor records could not be read (${res.status})`);
      const file: { sha?: unknown; content?: unknown } = await res.json();
      if (typeof file.sha !== "string" || !file.sha || typeof file.content !== "string") throw new Error("Invalid GitHub sponsor records");
      const bookings: unknown = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
      if (!isRecord(bookings)) throw new Error("Invalid GitHub sponsor records");
      const mode = sponsorPaymentMode();
      if (mode) lastGoodBookingsByMode.set(mode, bookings as Bookings);
      return { bookings: bookings as Bookings, sha: file.sha };
    } finally {
      if (coalesceKey && inflightBookingsReads.get(coalesceKey) === pending) {
        inflightBookingsReads.delete(coalesceKey);
      }
    }
  })();
  if (coalesceKey) inflightBookingsReads.set(coalesceKey, pending);
  return pending;
}

export const readSponsorBooking = async (id: SponsorPlacementId) => (await readBookings()).bookings[bookingKey(id)];

export async function updateSponsorBooking(
  id: SponsorPlacementId,
  update: (current: Booking | undefined) => Booking | undefined
): Promise<UpdateSponsorBookingResult> {
  const key = bookingKey(id);
  for (let attempt = 0; attempt < 4; attempt++) {
    const { bookings, sha } = await readBookings();
    const current = bookings[key];
    const next = update(current);
    if (!next || next === current) return { previous: current, booking: current, updated: false };
    const updatedBookings: Bookings = { ...bookings, [key]: next };
    const res = await githubContents("bookings.json", {
      method: "PUT",
      body: JSON.stringify({ message: `Update sponsor booking for ${id}`, content: Buffer.from(JSON.stringify(updatedBookings, null, 2) + "\n").toString("base64"), sha, branch }),
    });
    if (res.ok) {
      const mode = sponsorPaymentMode();
      if (mode) lastGoodBookingsByMode.set(mode, updatedBookings);
      return { previous: current, booking: next, updated: true };
    }
    if (res.status !== 409) throw new Error(`GitHub sponsor record could not be written (${res.status})`);
  }
  throw new Error("GitHub sponsor record changed during each write attempt");
}

export async function recordUnmatchedSponsorPayment(record: UnmatchedSponsorPayment): Promise<void> {
  const safeId = `${record.placement}-${record.dodoId}-${record.bookingId}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const path = `reconciliation/${record.mode}/${safeId}.json`;
  const content = Buffer.from(JSON.stringify(record, null, 2) + "\n").toString("base64");
  const message = `Record unmatched sponsor payment for ${record.placement} (${record.dodoId})`;
  const log = { reason: record.reason, placement: record.placement, bookingId: record.bookingId, dodoId: record.dodoId, autoCancelStatus: record.autoCancelStatus, autoRefundStatus: record.autoRefundStatus };

  let sha: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await githubContents(path, { method: "PUT", body: JSON.stringify({ message, content, branch, ...(sha ? { sha } : {}) }) });
    if (res.ok) { console.error("Recorded unmatched sponsor payment for reconciliation", log); return; }
    if ((res.status === 409 || res.status === 422) && attempt === 0) {
      const existing = await githubContents(path);
      const file: { sha?: unknown } = existing.ok ? await existing.json().catch(() => ({})) : {};
      if (typeof file.sha === "string" && file.sha) { sha = file.sha; continue; }
      console.error("Recorded unmatched sponsor payment for reconciliation (existing record kept)", log);
      return;
    }
    if (res.status === 409 || res.status === 422) return;
    throw new Error(`GitHub reconciliation record could not be written (${res.status})`);
  }
}

export async function saveSponsorLogo(path: string, content: string): Promise<boolean> {
  const res = await githubContents(path, { method: "PUT", body: JSON.stringify({ message: "Store sponsor logo for review", content, branch }) });
  if (res.ok) return true;
  if (res.status !== 409 && res.status !== 422) throw new Error(`GitHub sponsor logo could not be written (${res.status})`);
  const existing = await githubContents(path, { method: "HEAD" });
  if (existing.ok) return true;
  throw new Error(`GitHub sponsor logo could not be checked (${existing.status})`);
}

export async function readSponsorLogoFile(file: string): Promise<SponsorLogoResult> {
  if (!logoFilePattern.test(file)) return { status: "not_found" };
  const cached = sponsorLogoCache.get(file);
  if (cached) return { status: "ok", bytes: cached.bytes, contentType: cached.contentType };
  if (!process.env.SPONSOR_GITHUB_TOKEN) return { status: "unavailable" };
  try {
    const res = await githubContents(`logos/${file}`);
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "unavailable" };
    const payload: { content?: unknown; encoding?: unknown } = await res.json();
    if (typeof payload.content !== "string" || payload.encoding !== "base64") return { status: "unavailable" };
    const ext = file.split(".").pop()?.toLowerCase();
    const contentType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    const decoded = Buffer.from(payload.content, "base64");
    const bytes = new Uint8Array(decoded.byteLength);
    bytes.set(decoded);
    sponsorLogoCache.set(file, { bytes, contentType });
    return { status: "ok", bytes, contentType };
  } catch (error) {
    console.error("Could not read sponsor logo from GitHub", error);
    return { status: "unavailable" };
  }
}

export function revalidateSponsorPages(placementId?: SponsorPlacementId) {
  revalidateTag(SPONSOR_BOOKINGS_TAG, { expire: 0 });
  for (const p of ["/", "/docs", "/library", "/sponsor"]) revalidatePath(p);
  if (placementId) revalidatePath(`/sponsor/checkout/${placementId}`);
  else revalidatePath("/sponsor/checkout/[placement]", "page");
}

function getManualSponsors(now: number): LiveSponsors {
  const packSponsors: Partial<Record<AvatarPack, Sponsor>> = {};
  for (const pack of PACKS) {
    const m = manualPackSponsors[pack.id];
    if (isSponsorActive(m, now)) packSponsors[pack.id] = m;
  }
  return { titleSponsor: isSponsorActive(manualTitleSponsor, now) ? manualTitleSponsor : null, packSponsors };
}

function resolveSponsors(bookings: Bookings, manual: LiveSponsors, now: number): LiveSponsors {
  let titleSponsor = manual.titleSponsor;
  const packSponsors: Partial<Record<AvatarPack, Sponsor>> = { ...manual.packSponsors };
  if (!titleSponsor) {
    const b = bookings[bookingKey("title")];
    if (isBookingActive(b, now)) titleSponsor = bookingToSponsor(b) ?? null;
  }
  for (const pack of PACKS) {
    if (packSponsors[pack.id]) continue;
    const b = bookings[bookingKey(pack.id)];
    const mapped = isBookingActive(b, now) ? bookingToSponsor(b) : undefined;
    if (mapped) packSponsors[pack.id] = mapped;
  }
  return { titleSponsor, packSponsors };
}

function evaluateAvailability(placements: readonly SponsorPlacementId[], bookings: Bookings | null, now: number): SponsorAvailabilityResult {
  const states = {} as Record<SponsorPlacementId, PlacementAvailabilityState>;
  for (const id of placements) {
    states[id] = isManuallyBooked(id) ? { status: "booked" }
      : !bookings ? { status: "unknown" }
      : isBookingActive(bookings[bookingKey(id)], now) ? { status: "booked" } : { status: "open" };
  }
  return { ok: bookings !== null, states };
}

export async function getLiveSponsors(): Promise<LiveSponsors> {
  const now = Date.now(), manual = getManualSponsors(now), mode = sponsorPaymentMode();
  if (!process.env.SPONSOR_GITHUB_TOKEN || !mode) return manual;
  try { return resolveSponsors((await readBookings({ revalidateSeconds: 300 })).bookings, manual, now); }
  catch (error) {
    console.error("Could not load live sponsors from GitHub", error);
    const cached = lastGoodBookingsByMode.get(mode);
    return cached ? resolveSponsors(cached, manual, now) : manual;
  }
}

export async function getSponsorAvailability(placements: readonly SponsorPlacementId[], options?: { fresh?: boolean }): Promise<SponsorAvailabilityResult & { liveSponsors: LiveSponsors }> {
  const now = Date.now(), manual = getManualSponsors(now), mode = sponsorPaymentMode();
  if (!process.env.SPONSOR_GITHUB_TOKEN || !mode) {
    const states = {} as Record<SponsorPlacementId, PlacementAvailabilityState>;
    for (const id of placements) states[id] = { status: isManuallyBooked(id) ? "booked" : "open" };
    return { ok: true, states, liveSponsors: manual };
  }
  try {
    const { bookings } = await readBookings(options?.fresh ? undefined : { revalidateSeconds: 300 });
    return { ...evaluateAvailability(placements, bookings, now), liveSponsors: resolveSponsors(bookings, manual, now) };
  } catch (error) {
    console.error("Could not load sponsor placement availability", error);
    const cached = lastGoodBookingsByMode.get(mode);
    return { ...evaluateAvailability(placements, null, now), liveSponsors: cached ? resolveSponsors(cached, manual, now) : manual };
  }
}

export const resetSponsorStoreCache = () => {
  lastGoodBookingsByMode.clear();
  inflightBookingsReads.clear();
  sponsorLogoCache.clear();
};
