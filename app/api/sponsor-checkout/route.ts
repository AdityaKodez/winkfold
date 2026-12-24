import { randomUUID } from "node:crypto";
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
import {
  findSponsorPlacement,
  normalizeWebsiteUrl,
  SPONSOR_EMAIL_RE,
} from "@/lib/sponsor-placements";
import {
  isBookingActive,
  readSponsorBooking,
  saveSponsorLogo,
} from "@/lib/sponsor-store";
import { methodNotAllowed, NOINDEX_ROBOTS_TAG, withNoIndex } from "@/lib/seo";

export const runtime = "nodejs";

const maxLogoBytes = 512 * 1024;

const reject = (message: string, status: number, fieldName?: string) =>
  Response.json(fieldName ? { error: message, field: fieldName } : { error: message }, {
    status,
    headers: { "X-Robots-Tag": NOINDEX_ROBOTS_TAG },
  });

const unavailable = (message = "This spot is already booked.") => reject(message, 409);

export function GET() {
  return methodNotAllowed();
}

function field(value: unknown, max: number) {
  const text = typeof value === "string" ? value.trim() : "";
  return text && text.length <= max && !/[\u0000-\u001f\u007f]/.test(text) ? text : "";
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
  const website = normalizeWebsiteUrl(field(form.get("website"), 480));
  const tagline = field(form.get("tagline"), 120);
  const name = field(form.get("name"), 100);
  const email = field(form.get("email"), 254);
  if (!placement) return reject("Invalid sponsor placement. Refresh the page and try again.", 400);
  if (!company) return reject("Enter your company or product name.", 400, "company");
  if (!website) return reject("Enter a valid website URL (for example, yourcompany.com).", 400, "website");
  if (!tagline) return reject("Enter a short tagline describing your product.", 400, "tagline");
  if (!name) return reject("Enter your full name.", 400, "name");
  if (!SPONSOR_EMAIL_RE.test(email)) return reject("Enter a valid email address.", 400, "email");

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

    const existing = await readSponsorBooking(placement.id);
    if (isBookingActive(existing, Date.now())) return unavailable();

    const id = randomUUID();
    const logoFile = logo ? `${id}.${logo.extension}` : undefined;
    if (logo && logoFile) {
      await saveSponsorLogo(`logos/${logoFile}`, logo.content);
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
          ...(logoFile ? { logo_file: logoFile } : {}),
        },
        return_url: returnUrl,
        cancel_url: cancelUrl,
      }),
    });
    if (!isCheckoutUrl(session.checkout_url) || !/^cks_[a-zA-Z0-9]+$/.test(session.session_id)) {
      throw new Error("Dodo did not return a hosted sponsor checkout");
    }

    return withNoIndex(Response.json({ checkoutUrl: session.checkout_url }));
  } catch (error) {
    console.error("Sponsor checkout could not be created", error);
    return reject("Checkout could not start. Please try again.", 502);
  }
}
