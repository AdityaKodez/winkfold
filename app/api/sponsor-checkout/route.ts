import { createHash, randomUUID } from "node:crypto";
import { decodeSponsorLogo } from "@/lib/sponsor-logo";
import {
  dodoRequest,
  isCheckoutUrl,
  isManuallyBooked,
  sponsorPaymentMode,
  sponsorProductId,
  sponsorSiteOrigin,
  sponsorSource,
} from "@/lib/sponsor-payments";
import { findSponsorPlacement, type SponsorPlacementId } from "@/lib/sponsor-placements";
import {
  attemptCookieName,
  CHECKOUT_EXPIRY_BUFFER_MS,
  DODO_CHECKOUT_LIFETIME_MS,
  inspectDodoCheckoutSession,
  isBookingActive,
  readSponsorBooking,
  revalidateSponsorPages,
  saveSponsorLogo,
  updateSponsorBooking,
  type PendingBooking,
} from "@/lib/sponsor-store";

export const runtime = "nodejs";

const sessionLifetime = DODO_CHECKOUT_LIFETIME_MS + CHECKOUT_EXPIRY_BUFFER_MS;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const maxLogoBytes = 512 * 1024;

function reject(message: string, status: number, fieldName?: string) {
  return Response.json(
    fieldName ? { error: message, field: fieldName } : { error: message },
    { status }
  );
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
      ["https:", "http:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password &&
      url.href.length <= 500
    ) {
      return url.href;
    }
  } catch {
    return undefined;
  }
}

function unavailable(message = "This spot is booked or has a checkout in progress.") {
  return reject(message, 409);
}

function readCookie(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function checkoutSuccessResponse(
  checkoutUrl: string,
  placement: SponsorPlacementId,
  attempt: string,
  origin: string
) {
  const maxAge = Math.ceil(sessionLifetime / 1000);
  const secure = origin.startsWith("https://") ? "; Secure" : "";
  return Response.json(
    { checkoutUrl },
    {
      headers: {
        "Set-Cookie": `${attemptCookieName(placement)}=${encodeURIComponent(attempt)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
      },
    }
  );
}

function computeSubmissionHash(input: {
  company: string;
  website: string;
  tagline: string;
  name: string;
  email: string;
  logoSha256?: string;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.company,
        input.website,
        input.tagline,
        input.name,
        input.email.toLowerCase(),
        input.logoSha256 ?? "",
      ])
    )
    .digest("hex");
}

export async function POST(request: Request) {
  const origin = sponsorSiteOrigin();
  if (
    !origin ||
    !sponsorPaymentMode() ||
    !process.env.DODO_PAYMENTS_API_KEY ||
    !process.env.DODO_PAYMENTS_WEBHOOK_KEY ||
    !process.env.SPONSOR_GITHUB_TOKEN
  ) {
    return reject("Sponsor checkout is temporarily unavailable.", 503);
  }
  if (request.headers.get("origin") !== origin) return reject("Open checkout from Winkfold.", 403);

  if (Number(request.headers.get("content-length")) > maxLogoBytes + 12000) {
    return reject("The logo must be 512 KB or smaller.", 413, "logo");
  }
  const form = await request.formData().catch(() => null);
  if (!form) return reject("Invalid sponsor form.", 400);

  const placement = findSponsorPlacement(form.get("placement"));
  const company = field(form.get("company"), 100);
  const website = websiteUrl(field(form.get("website"), 480));
  const tagline = field(form.get("tagline"), 120);
  const name = field(form.get("name"), 100);
  const email = field(form.get("email"), 254);
  const formAttempt = field(form.get("attempt"), 36);
  if (!placement || !uuid.test(formAttempt)) {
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
    if (file && file.size > maxLogoBytes) {
      return reject("The logo must be 512 KB or smaller.", 413, "logo");
    }
    const logo = file ? await decodeSponsorLogo(Buffer.from(await file.arrayBuffer())) : undefined;
    if (file && !logo) {
      return reject("Choose a valid, complete PNG, JPEG, or WebP logo.", 400, "logo");
    }
    const removeLogo = form.get("removeLogo") === "1";

    const now = Date.now();
    const existing = await readSponsorBooking(placement.id);
    if (isBookingActive(existing, now)) return unavailable();

    const cookieAttempt = readCookie(
      request.headers.get("cookie"),
      attemptCookieName(placement.id)
    );
    const attempt =
      existing?.state === "pending" &&
      cookieAttempt &&
      uuid.test(cookieAttempt) &&
      existing.attempt === cookieAttempt
        ? cookieAttempt
        : formAttempt;

    const isExistingHolder = existing?.state === "pending" && existing.attempt === attempt;
    const preservedLogoPath =
      !logo && !removeLogo && isExistingHolder ? existing.logoPath : undefined;
    const preservedLogoSha256 =
      !logo && !removeLogo && isExistingHolder ? existing.logoSha256 : undefined;
    const effectiveLogoSha256 = logo?.sha256 ?? preservedLogoSha256;

    const submissionHash = computeSubmissionHash({
      company,
      website,
      tagline,
      name,
      email,
      logoSha256: effectiveLogoSha256,
    });

    if (existing?.state === "pending") {
      const isHolder = isExistingHolder;

      if (!isHolder && existing.expiresAt > now) {
        return unavailable();
      }

      const dodoState = await inspectDodoCheckoutSession(existing.sessionId, existing.expiresAt, now);
      if (dodoState === "in_progress_or_paid" || dodoState === "unknown") {
        return unavailable(
          isHolder
            ? "Payment for this checkout is already in progress or completed."
            : "This spot is booked or has a checkout in progress."
        );
      }

      if (!isHolder && dodoState === "open_unpaid") {
        return unavailable();
      }

      if (isHolder && dodoState === "open_unpaid") {
        const isIdentical =
          Boolean(existing.submissionHash) && existing.submissionHash === submissionHash;
        if (isIdentical && isCheckoutUrl(existing.checkoutUrl)) {
          return checkoutSuccessResponse(existing.checkoutUrl, placement.id, attempt, origin);
        }
        // Holder corrected their details or changed/removed their logo: fall through to create a fresh session.
      }
    }

    const id = randomUUID();
    const logoPath = logo ? `logos/${id}.${logo.extension}` : preservedLogoPath;
    // Upload the optional logo before creating the checkout session or committing the booking
    // so a failed upload never strands a reservation.
    if (logo && logoPath) {
      await saveSponsorLogo(logoPath, logo.content);
    }

    const returnUrl = `${origin}/sponsor?checkout=returned&placement=${encodeURIComponent(placement.id)}`;
    const cancelUrl = `${origin}/sponsor?checkout=cancelled&placement=${encodeURIComponent(placement.id)}`;

    const session = await dodoRequest("/checkouts", {
      method: "POST",
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { name, email },
        metadata: {
          source: sponsorSource,
          placement: placement.id,
          booking_id: id,
          company,
          website,
          tagline,
        },
        return_url: returnUrl,
        cancel_url: cancelUrl,
      }),
    });
    if (!isCheckoutUrl(session.checkout_url) || !/^cks_[a-zA-Z0-9]+$/.test(session.session_id)) {
      throw new Error("Dodo did not return a hosted sponsor checkout");
    }

    const createdAt = Date.now();
    const pending: PendingBooking = {
      id,
      attempt,
      state: "pending",
      checkoutUrl: session.checkout_url,
      sessionId: session.session_id,
      createdAt,
      expiresAt: createdAt + sessionLifetime,
      logoPath,
      logoSha256: effectiveLogoSha256,
      submissionHash,
    };

    // Only the checkout whose reservation wins can be returned to a buyer.
    const saved = await updateSponsorBooking(placement.id, (current) => {
      if (current?.id !== existing?.id || current?.state !== existing?.state) return current;
      return pending;
    });
    if (saved.updated && saved.booking?.state === "pending" && saved.booking.id === id) {
      try {
        revalidateSponsorPages(placement.id);
      } catch {
        // Ignore revalidation errors outside a Next.js request store.
      }
      return checkoutSuccessResponse(saved.booking.checkoutUrl, placement.id, attempt, origin);
    }
    return unavailable();
  } catch (error) {
    console.error("Sponsor checkout could not be created", error);
    return reject("Checkout could not start. Please try again.", 502);
  }
}
