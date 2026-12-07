import { sponsorPaymentMode } from "@/lib/sponsor-payments";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";

export type PendingBooking = {
  id: string;
  state: "pending";
  attempt: string;
  checkoutUrl: string;
  sessionId: string;
  expiresAt: number;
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
};

type Booking = PendingBooking | PaidBooking;
type Bookings = Record<string, Booking | undefined>;

export const TITLE_SPONSOR_DURATION_MS = 90 * 24 * 60 * 60 * 1000;

export function isBookingActive(booking: Booking | undefined, now = Date.now()): booking is PaidBooking {
  return booking?.state === "paid" && (booking.endsAt === undefined || booking.endsAt > now);
}

const branch = "sponsor-bookings";

function bookingKey(id: SponsorPlacementId) {
  const mode = sponsorPaymentMode();
  if (!mode) throw new Error("Sponsor bookings require a payment mode");
  return `${mode}/${id}`;
}

async function githubContents(path: string, init?: RequestInit) {
  const token = process.env.SPONSOR_GITHUB_TOKEN;
  if (!token) throw new Error("GitHub sponsor bookings are missing a token");
  const ref = init?.method === "PUT" ? "" : `?ref=${branch}`;
  return fetch(`https://api.github.com/repos/AdityaKodez/winkfold/contents/${path}${ref}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
}

async function readBookings() {
  const response = await githubContents("bookings.json");
  if (!response.ok) throw new Error(`GitHub sponsor records could not be read (${response.status})`);
  const file: { sha: string; content: string } = await response.json();
  const bookings: Bookings = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  if (!file.sha || !bookings || typeof bookings !== "object" || Array.isArray(bookings)) {
    throw new Error("Invalid GitHub sponsor records");
  }
  return { bookings, sha: file.sha };
}

export async function readSponsorBooking(id: SponsorPlacementId) {
  const { bookings } = await readBookings();
  return bookings[bookingKey(id)];
}

// Retry against the latest document so updates to separate placements are preserved.
export async function updateSponsorBooking(
  id: SponsorPlacementId,
  update: (current: Booking | undefined) => Booking | undefined,
) {
  const key = bookingKey(id);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { bookings, sha } = await readBookings();
    const current = bookings[key];
    const next = update(current);
    if (!next || next === current) return current;

    const content = Buffer.from(JSON.stringify({ ...bookings, [key]: next }, null, 2) + "\n").toString("base64");
    const response = await githubContents("bookings.json", {
      method: "PUT",
      body: JSON.stringify({ message: `Update sponsor booking for ${id}`, content, sha, branch }),
    });
    if (response.ok) return next;
    if (response.status !== 409) throw new Error(`GitHub sponsor record could not be written (${response.status})`);
  }
  throw new Error("GitHub sponsor record changed during each write attempt");
}

export async function saveSponsorLogo(path: string, content?: string) {
  if (content) {
    const response = await githubContents(path, {
      method: "PUT",
      body: JSON.stringify({ message: "Store sponsor logo for review", content, branch }),
    });
    if (response.ok) return true;
    if (response.status !== 409 && response.status !== 422) {
      throw new Error(`GitHub sponsor logo could not be written (${response.status})`);
    }
  }

  const existing = await githubContents(path, { method: "HEAD" });
  if (existing.ok) return true;
  if (existing.status === 404 && !content) return false;
  throw new Error(`GitHub sponsor logo could not be checked (${existing.status})`);
}

export async function bookedSponsorPlacements(placements: readonly SponsorPlacementId[]) {
  if (!process.env.SPONSOR_GITHUB_TOKEN || !sponsorPaymentMode()) return [];
  try {
    const { bookings } = await readBookings();
    const now = Date.now();
    return placements.filter((id) => isBookingActive(bookings[bookingKey(id)], now));
  } catch (error) {
    console.error("Could not load booked sponsor placements", error);
    return [];
  }
}
