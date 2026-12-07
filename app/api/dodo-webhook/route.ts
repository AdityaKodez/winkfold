import { revalidatePath } from "next/cache";
import { Webhook } from "standardwebhooks";
import { dodoRequest, sponsorPaymentMode, sponsorProductId, sponsorSource } from "@/lib/sponsor-payments";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import { TITLE_SPONSOR_DURATION_MS, updateSponsorBooking } from "@/lib/sponsor-store";

export const runtime = "nodejs";

type DodoEvent = {
  type?: string;
  data?: {
    payment_id?: string;
    checkout_session_id?: string;
    subscription_id?: string;
    product_id?: string;
    product_cart?: { product_id?: string; quantity?: number }[];
    status?: string;
    metadata?: Record<string, string | undefined>;
  };
};

export async function POST(request: Request) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!secret || !sponsorPaymentMode()) return new Response("Webhook unavailable.", { status: 503 });

  let event: DodoEvent;
  try {
    event = new Webhook(secret).verify(await request.text(), {
      "webhook-id": request.headers.get("webhook-id") ?? "",
      "webhook-signature": request.headers.get("webhook-signature") ?? "",
      "webhook-timestamp": request.headers.get("webhook-timestamp") ?? "",
    }) as DodoEvent;
  } catch {
    return new Response("Invalid webhook signature.", { status: 400 });
  }

  const { data, type } = event ?? {};
  const metadata = data?.metadata;
  if (!data || metadata?.source !== sponsorSource) return new Response(null, { status: 204 });

  const placement = findSponsorPlacement(metadata.placement);
  const id = metadata.booking_id;
  if (!placement || !id) return new Response("Invalid sponsor booking.", { status: 400 });

  const title = placement.id === "title";
  const payment = title && type === "payment.succeeded" && data.status === "succeeded";
  const activation = !title && type === "subscription.active" && data.status === "active";
  const ended = !title && (type === "subscription.cancelled" || type === "subscription.expired");
  if (!payment && !activation && !ended) return new Response(null, { status: 204 });

  const productId = sponsorProductId(placement.id);
  if (!productId) return new Response("Sponsor product unavailable.", { status: 503 });
  const dodoId = title ? data.payment_id : data.subscription_id;
  const correctProduct = title
    ? data.product_cart?.length === 1 && data.product_cart[0].product_id === productId && data.product_cart[0].quantity === 1
    : data.product_id === productId;
  if (!dodoId || !correctProduct) return new Response("Sponsor product mismatch.", { status: 400 });

  const { company, website, tagline } = metadata;
  if (!company || !website || !tagline) return new Response("Missing sponsor details.", { status: 400 });

  try {
    if (ended) {
      const subscription = await dodoRequest(`/subscriptions/${encodeURIComponent(dodoId)}`);
      if (subscription.status !== "cancelled" && subscription.status !== "expired") {
        return new Response(null, { status: 204 });
      }
    }

    await updateSponsorBooking(placement.id, (current) => {
      if (!current || current.id !== id || current.state === "ended") return current;
      if (current.state === "paid" && (current.dodoId !== dodoId || !ended)) return current;
      if (payment && current.state === "pending" && data.checkout_session_id !== current.sessionId) {
        throw new Error("Sponsor payment does not match its checkout session");
      }
      const paidAt = current.state === "paid" && current.paidAt ? current.paidAt : Date.now();
      const endsAt = title ? paidAt + TITLE_SPONSOR_DURATION_MS : undefined;
      return {
        id,
        state: ended ? "ended" : "paid",
        dodoId,
        company,
        website,
        tagline,
        logoPath: current.logoPath,
        paidAt,
        ...(endsAt ? { endsAt } : {}),
      };
    });
    revalidatePath("/");
    revalidatePath("/docs");
    revalidatePath("/library");
    revalidatePath("/sponsor");
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Sponsor webhook could not update GitHub", error);
    return new Response("Could not record sponsor booking.", { status: 503 });
  }
}
