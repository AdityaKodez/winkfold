import { Webhook } from "standardwebhooks";
import { dodoRequest, sponsorPaymentMode, sponsorProductId, sponsorSource } from "@/lib/sponsor-payments";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import {
  addCalendarMonths,
  recordUnmatchedSponsorPayment,
  revalidateSponsorPages,
  SUBSCRIPTION_GRACE_PERIOD_MS,
  TITLE_SPONSOR_MONTHS,
  updateSponsorBooking,
  type Booking,
  type PaidBooking,
} from "@/lib/sponsor-store";

export const runtime = "nodejs";

type DodoEvent = {
  type?: string;
  timestamp?: string;
  data?: {
    payment_id?: string;
    checkout_session_id?: string;
    subscription_id?: string;
    product_id?: string;
    product_cart?: { product_id?: string; quantity?: number }[];
    status?: string;
    next_billing_date?: string | null;
    expires_at?: string | null;
    past_due_ends_at?: string | null;
    metadata?: Record<string, string | undefined>;
  };
};

function parseTimestamp(value: unknown): number | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseWebhookTimestampMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

export async function POST(request: Request) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  const mode = sponsorPaymentMode();
  if (!secret || !mode) return new Response("Webhook unavailable.", { status: 503 });

  const webhookTimestamp = request.headers.get("webhook-timestamp") ?? "";
  let event: DodoEvent;
  try {
    event = new Webhook(secret).verify(await request.text(), {
      "webhook-id": request.headers.get("webhook-id") ?? "",
      "webhook-signature": request.headers.get("webhook-signature") ?? "",
      "webhook-timestamp": webhookTimestamp,
    }) as DodoEvent;
  } catch {
    return new Response("Invalid webhook signature.", { status: 400 });
  }

  const { data, type } = event ?? {};
  const metadata = data?.metadata;
  if (!data || !type || metadata?.source !== sponsorSource) return new Response(null, { status: 204 });

  const placement = findSponsorPlacement(metadata.placement);
  const id = metadata.booking_id;
  if (!placement || !id) return new Response("Invalid sponsor booking.", { status: 400 });

  const title = placement.id === "title";
  const payment = title && type === "payment.succeeded" && data.status === "succeeded";
  const activation = !title && type === "subscription.active" && data.status === "active";
  const renewal =
    !title &&
    type === "subscription.renewed" &&
    (data.status === "active" || data.status === undefined);
  const hold =
    !title &&
    ((type === "subscription.on_hold" && (data.status === "on_hold" || data.status === undefined)) ||
      (type === "subscription.past_due" &&
        (data.status === "past_due" || data.status === undefined)));
  const ended =
    !title &&
    (type === "subscription.cancelled" ||
      type === "subscription.expired" ||
      type === "subscription.failed");

  if (!payment && !activation && !renewal && !hold && !ended) {
    return new Response(null, { status: 204 });
  }

  const productId = sponsorProductId(placement.id);
  if (!productId) return new Response("Sponsor product unavailable.", { status: 503 });
  const dodoId = title ? data.payment_id : data.subscription_id;
  const correctProduct = title
    ? data.product_cart?.length === 1 &&
      data.product_cart[0].product_id === productId &&
      data.product_cart[0].quantity === 1
    : data.product_id === productId;
  if (!dodoId || !correctProduct) return new Response("Sponsor product mismatch.", { status: 400 });

  const { company, website, tagline } = metadata;
  if (!company || !website || !tagline) return new Response("Missing sponsor details.", { status: 400 });

  // Prefer the event's own timestamp: retried deliveries get a fresh header
  // timestamp, which would defeat the out-of-order guard below. Clamp future
  // skew so a bad clock cannot block later events for hours.
  const receivedAt = Date.now();
  const eventAt = Math.min(
    parseTimestamp(event.timestamp) ?? parseWebhookTimestampMs(webhookTimestamp) ?? receivedAt,
    receivedAt
  );
  const isSuccessfulPayment = payment || activation || renewal;

  try {
    if (ended) {
      const subscription = await dodoRequest(`/subscriptions/${encodeURIComponent(dodoId)}`, {
        allowNotFound: true,
      });
      if (
        subscription &&
        subscription.status !== "cancelled" &&
        subscription.status !== "expired" &&
        subscription.status !== "failed"
      ) {
        return new Response(null, { status: 204 });
      }
    }

    let unmatchedReason: string | undefined;
    let unmatchedCurrent: Booking | undefined;

    const result = await updateSponsorBooking(placement.id, (current) => {
      unmatchedReason = undefined;
      unmatchedCurrent = current;

      if (isSuccessfulPayment) {
        if (!current) {
          unmatchedReason = "booking_missing";
          return current;
        }
        if (current.id !== id) {
          unmatchedReason = "booking_replaced";
          return current;
        }
        if (current.state === "ended") {
          unmatchedReason = "booking_ended";
          return current;
        }
        if (current.state === "paid" && current.dodoId !== dodoId) {
          unmatchedReason = "dodo_id_mismatch";
          return current;
        }
        if (payment && current.state === "pending" && data.checkout_session_id !== current.sessionId) {
          unmatchedReason = "checkout_session_mismatch";
          return current;
        }

        const now = Date.now();
        if (title) {
          if (current.state === "paid" && current.dodoId === dodoId) {
            return current;
          }
          const paidAt = now;
          const endsAt = addCalendarMonths(paidAt, TITLE_SPONSOR_MONTHS);
          const next: PaidBooking = {
            id,
            state: "paid",
            dodoId,
            company,
            website,
            tagline,
            logoPath: current.logoPath,
            paidAt,
            endsAt,
            lastEventAt: eventAt,
          };
          return next;
        }

        // Pack subscription activation, recovery from hold, or renewal
        if (
          current.state === "paid" &&
          typeof current.lastEventAt === "number" &&
          eventAt <= current.lastEventAt
        ) {
          return current;
        }

        const isRecovering =
          current.state === "paid" &&
          (current.subscriptionStatus === "on_hold" || current.subscriptionStatus === "past_due");
        const paidAt =
          current.state === "paid" &&
          typeof current.paidAt === "number" &&
          Number.isFinite(current.paidAt)
            ? current.paidAt
            : now;
        const parsedNextBilling = parseTimestamp(data.next_billing_date);
        const previousPaidThrough =
          current.state === "paid" &&
          typeof current.paidThroughAt === "number" &&
          Number.isFinite(current.paidThroughAt)
            ? current.paidThroughAt
            : undefined;

        if (
          current.state === "paid" &&
          current.dodoId === dodoId &&
          !renewal &&
          !isRecovering &&
          previousPaidThrough !== undefined &&
          previousPaidThrough > now &&
          (parsedNextBilling === undefined || parsedNextBilling <= previousPaidThrough)
        ) {
          return current;
        }

        const baseline = Math.max(previousPaidThrough ?? paidAt, now);
        const fallbackNextBilling = addCalendarMonths(baseline, 1);
        const candidatePaidThrough =
          parsedNextBilling !== undefined && parsedNextBilling > now
            ? parsedNextBilling
            : fallbackNextBilling;
        const nextPaidThroughAt = Math.max(previousPaidThrough ?? 0, candidatePaidThrough);

        const next: PaidBooking = {
          id,
          state: "paid",
          dodoId,
          company,
          website,
          tagline,
          logoPath: current.logoPath,
          paidAt,
          paidThroughAt: nextPaidThroughAt,
          subscriptionStatus: "active",
          lastEventAt: eventAt,
        };
        return next;
      }

      if (hold) {
        if (!current || current.id !== id || current.state !== "paid" || current.dodoId !== dodoId) {
          return current;
        }
        if (typeof current.lastEventAt === "number" && eventAt < current.lastEventAt) {
          return current;
        }
        const now = Date.now();
        const holdStartedAt = current.holdStartedAt ?? now;
        const defaultGraceEndsAt = holdStartedAt + SUBSCRIPTION_GRACE_PERIOD_MS;
        const eventGraceEnd =
          parseTimestamp(data.past_due_ends_at) ?? parseTimestamp(data.expires_at);
        const graceEndsAt = eventGraceEnd
          ? Math.min(defaultGraceEndsAt, eventGraceEnd)
          : defaultGraceEndsAt;
        const eventPaidThrough = parseTimestamp(data.next_billing_date);
        const paidThroughAt =
          eventPaidThrough !== undefined && current.paidThroughAt !== undefined
            ? Math.max(eventPaidThrough, current.paidThroughAt)
            : eventPaidThrough ?? current.paidThroughAt;

        const next: PaidBooking = {
          ...current,
          subscriptionStatus: type === "subscription.past_due" ? "past_due" : "on_hold",
          holdStartedAt,
          graceEndsAt,
          ...(paidThroughAt ? { paidThroughAt } : {}),
          lastEventAt: eventAt,
        };
        return next;
      }

      // Subscription ended (cancelled / expired / failed)
      if (!current || current.id !== id || current.state === "ended") return current;
      if (
        current.state === "paid" &&
        typeof current.lastEventAt === "number" &&
        eventAt < current.lastEventAt
      ) {
        return current;
      }
      if (current.state === "paid" && current.dodoId !== dodoId) return current;
      const paidAt = current.state === "paid" ? current.paidAt : undefined;
      const next: PaidBooking = {
        id,
        state: "ended",
        dodoId,
        company,
        website,
        tagline,
        logoPath: current.logoPath,
        ...(paidAt ? { paidAt } : {}),
        ...(current.state === "paid" && current.paidThroughAt
          ? { paidThroughAt: current.paidThroughAt }
          : {}),
        lastEventAt: eventAt,
      };
      return next;
    });

    if (unmatchedReason) {
      await recordUnmatchedSponsorPayment({
        reason: unmatchedReason,
        mode,
        placement: placement.id,
        bookingId: id,
        dodoId,
        checkoutSessionId: data.checkout_session_id,
        eventType: type,
        eventStatus: data.status,
        company,
        website,
        tagline,
        currentBookingId: unmatchedCurrent?.id,
        currentBookingState: unmatchedCurrent?.state,
        receivedAt: new Date().toISOString(),
      });
      return new Response(null, { status: 204 });
    }

    if (result.updated) {
      try {
        revalidateSponsorPages(placement.id);
      } catch {
        // Ignore revalidation errors outside a Next.js request store.
      }
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Sponsor webhook could not update GitHub", error);
    return new Response("Could not record sponsor booking.", { status: 503 });
  }
}
