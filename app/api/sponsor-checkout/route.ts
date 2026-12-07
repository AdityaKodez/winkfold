import { randomUUID } from "node:crypto";
import {
  dodoRequest,
  isCheckoutUrl,
  isManuallyBooked,
  sponsorPaymentMode,
  sponsorProductId,
  sponsorSiteOrigin,
  sponsorSource,
} from "@/lib/sponsor-payments";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import {
  isBookingActive,
  readSponsorBooking,
  saveSponsorLogo,
  updateSponsorBooking,
  type PendingBooking,
} from "@/lib/sponsor-store";

export const runtime = "nodejs";

const sessionLifetime = 24 * 60 * 60 * 1000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const maxLogoBytes = 512 * 1024;

type Logo = { extension: "png" | "jpg" | "webp"; content: string };

function reject(message: string, status: number, fieldName?: string) {
  return Response.json(fieldName ? { error: message, field: fieldName } : { error: message }, { status });
}

function field(value: unknown, max: number) {
  const text = typeof value === "string" ? value.trim() : "";
  return text && text.length <= max && !/[\u0000-\u001f\u007f]/.test(text) ? text : "";
}

function websiteUrl(input: string) {
  if (!input || /\s/.test(input)) return undefined;
  try {
    const url = new URL(input.includes("://") ? input : `https://${input}`);
    if (
      ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") &&
      !url.username && !url.password && url.href.length <= 500
    ) return url.href;
  } catch {
    return undefined;
  }
}

function unavailable() {
  return reject("This spot is booked or has a checkout in progress.", 409);
}

async function readLogo(file: File): Promise<Logo | undefined> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const content = bytes.toString("base64");
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return { extension: "png", content };
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return { extension: "jpg", content };
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return { extension: "webp", content };
  }
}

async function openCheckout(booking: PendingBooking, logo: Logo | undefined) {
  if (!isCheckoutUrl(booking.checkoutUrl)) throw new Error("Invalid sponsor checkout URL");
  if (booking.logoPath) {
    const content = logo && booking.logoPath.endsWith(`.${logo.extension}`) ? logo.content : undefined;
    if (!await saveSponsorLogo(booking.logoPath, content)) {
      return reject("Choose the logo from your original submission to continue.", 400);
    }
  }
  return Response.json({ checkoutUrl: booking.checkoutUrl });
}

export async function POST(request: Request) {
  const origin = sponsorSiteOrigin();
  if (!origin || !sponsorPaymentMode() || !process.env.DODO_PAYMENTS_API_KEY ||
    !process.env.DODO_PAYMENTS_WEBHOOK_KEY || !process.env.SPONSOR_GITHUB_TOKEN) {
    return reject("Sponsor checkout is temporarily unavailable.", 503);
  }
  if (request.headers.get("origin") !== origin) return reject("Open checkout from Winkfold.", 403);

  if (Number(request.headers.get("content-length")) > maxLogoBytes + 12000) {
    return reject("The logo must be 512 KB or smaller.", 413);
  }
  const form = await request.formData().catch(() => null);
  if (!form) return reject("Invalid sponsor form.", 400);
  const placement = findSponsorPlacement(form.get("placement"));
  const company = field(form.get("company"), 100);
  const website = websiteUrl(field(form.get("website"), 480));
  const tagline = field(form.get("tagline"), 120);
  const name = field(form.get("name"), 100);
  const email = field(form.get("email"), 254);
  const attempt = field(form.get("attempt"), 36);
  if (!placement || !uuid.test(attempt)) {
    return reject("Invalid checkout session. Refresh the page and try again.", 400);
  }
  if (!company) return reject("Enter your company or product name.", 400, "company");
  if (!website) return reject("Enter a valid website URL (for example, yourcompany.com).", 400, "website");
  if (!tagline) return reject("Enter a short tagline describing your product.", 400, "tagline");
  if (!name) return reject("Enter your full name.", 400, "name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reject("Enter a valid email address.", 400, "email");
  }
  const productId = sponsorProductId(placement.id);
  if (!productId) return reject("Checkout for this spot is temporarily unavailable.", 503);
  if (isManuallyBooked(placement.id)) return unavailable();

  try {
    const upload = form.get("logo");
    const file = upload instanceof File && upload.size > 0 ? upload : undefined;
    if (file && file.size > maxLogoBytes) return reject("The logo must be 512 KB or smaller.", 413, "logo");
    const logo = file ? await readLogo(file) : undefined;
    if (file && !logo) return reject("Choose a PNG, JPEG, or WebP logo.", 400, "logo");

    const existing = await readSponsorBooking(placement.id);
    if (isBookingActive(existing)) return unavailable();
    if (existing?.state === "pending") {
      if (existing.expiresAt > Date.now()) {
        if (existing.attempt === attempt) return await openCheckout(existing, logo);
        return unavailable();
      }
      const status = await dodoRequest(`/checkouts/${encodeURIComponent(existing.sessionId)}`);
      const unpaid = status.payment_status == null && status.payment_id == null;
      if (status.id !== existing.sessionId || !(unpaid || ["failed", "cancelled"].includes(status.payment_status))) {
        return unavailable();
      }
    }

    const id = randomUUID();
    const session = await dodoRequest("/checkouts", {
      method: "POST",
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { name, email },
        metadata: { source: sponsorSource, placement: placement.id, booking_id: id, company, website, tagline },
        return_url: `${origin}/sponsor?checkout=returned`,
        cancel_url: `${origin}/sponsor`,
      }),
    });
    if (!isCheckoutUrl(session.checkout_url) || !/^cks_[a-zA-Z0-9]+$/.test(session.session_id)) {
      throw new Error("Dodo did not return a hosted sponsor checkout");
    }

    const pending: PendingBooking = {
      id, attempt, state: "pending",
      checkoutUrl: session.checkout_url,
      sessionId: session.session_id,
      expiresAt: Date.now() + sessionLifetime,
      logoPath: logo ? `logos/${id}.${logo.extension}` : undefined,
    };
    // Only the checkout whose reservation wins can be returned to a buyer.
    const saved = await updateSponsorBooking(placement.id, (current) => {
      if (current?.id !== existing?.id || current?.state !== existing?.state) return current;
      return pending;
    });
    if (saved?.state === "pending" && saved.attempt === attempt) return await openCheckout(saved, logo);
    return unavailable();
  } catch (error) {
    console.error("Sponsor checkout could not be created", error);
    return reject("Checkout could not start. Please try again.", 502);
  }
}
