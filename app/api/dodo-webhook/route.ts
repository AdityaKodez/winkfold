import { Webhook } from "standardwebhooks";
import {
  DodoApiError,
  dodoRequest,
  isManuallyBooked,
  sponsorPaymentMode,
  sponsorProductId,
  sponsorSource,
} from "@/lib/sponsor-payments";
import { findSponsorPlacement, type SponsorPlacementId } from "@/lib/sponsor-placements";
import {
  addCalendarMonths,
  isBookingActive,
  logoFileToPath,
  recordUnmatchedSponsorPayment,
  revalidateSponsorPages,
  SUBSCRIPTION_GRACE_PERIOD_MS,
  TITLE_SPONSOR_MONTHS,
  updateSponsorBooking,
  type Booking,
  type PaidBooking,
  type UnmatchedSponsorPayment,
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

type CollisionRemediation = {
  autoCancelStatus: NonNullable<UnmatchedSponsorPayment["autoCancelStatus"]>;
  autoCancelError?: string;
  autoRefundStatus: NonNullable<UnmatchedSponsorPayment["autoRefundStatus"]>;
  autoRefundIds?: string[];
  autoRefundPaymentIds?: string[];
  autoRefundError?: string;
  shouldRetry: boolean;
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

function isTransientDodoError(error: unknown): boolean {
  return !(error instanceof DodoApiError && error.status >= 400 && error.status < 500);
}

function isAlreadyRefundedError(error: unknown): boolean {
  return (
    error instanceof DodoApiError &&
    (error.status === 400 || error.status === 409 || error.status === 422) &&
    /already\s+refund/i.test(error.body)
  );
}

function isAlreadyCancelledError(error: unknown): boolean {
  return (
    error instanceof DodoApiError &&
    (error.status === 400 || error.status === 409 || error.status === 422) &&
    /already\s+(cancel|ended|expired)/i.test(error.body)
  );
}

function errorSummary(error: unknown): string {
  if (error instanceof DodoApiError) {
    return error.body ? `${error.message}: ${error.body}` : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

async function refundDodoPayment(
  paymentId: string,
  context: { placement: SponsorPlacementId; bookingId: string; reason: string }
): Promise<{ status: "refunded" | "already_refunded"; refundId?: string }> {
  const existing = await dodoRequest(`/payments/${encodeURIComponent(paymentId)}`, {
    allowNotFound: true,
  });
  if (existing && existing.refund_status === "full") {
    return { status: "already_refunded" };
  }

  try {
    const refund = await dodoRequest("/refunds", {
      method: "POST",
      body: JSON.stringify({
        payment_id: paymentId,
        reason: "Sponsor placement was already booked by another buyer before checkout completed.",
        metadata: {
          source: sponsorSource,
          placement: context.placement,
          booking_id: context.bookingId,
          collision_reason: context.reason,
        },
      }),
    });
    return {
      status: "refunded",
      refundId: typeof refund?.refund_id === "string" ? refund.refund_id : undefined,
    };
  } catch (error) {
    if (isAlreadyRefundedError(error)) {
      return { status: "already_refunded" };
    }
    throw error;
  }
}

async function remediateCollidingPayment(input: {
  title: boolean;
  placement: SponsorPlacementId;
  bookingId: string;
  dodoId: string;
  eventPaymentId?: string;
  reason: string;
}): Promise<CollisionRemediation> {
  let autoCancelStatus: CollisionRemediation["autoCancelStatus"] = input.title
    ? "skipped"
    : "failed";
  let autoCancelError: string | undefined;
  let shouldRetry = false;

  if (!input.title) {
    try {
      const subscription = await dodoRequest(`/subscriptions/${encodeURIComponent(input.dodoId)}`, {
        allowNotFound: true,
      });
      if (
        !subscription ||
        subscription.status === "cancelled" ||
        subscription.status === "expired" ||
        subscription.status === "failed"
      ) {
        autoCancelStatus = "already_ended";
      } else {
        await dodoRequest(`/subscriptions/${encodeURIComponent(input.dodoId)}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "cancelled",
            cancellation_comment:
              "Auto-cancelled: sponsor placement was already booked by another buyer.",
          }),
        });
        autoCancelStatus = "cancelled";
      }
    } catch (error) {
      if (isAlreadyCancelledError(error)) {
        autoCancelStatus = "already_ended";
      } else {
        autoCancelStatus = "failed";
        autoCancelError = errorSummary(error);
        if (isTransientDodoError(error)) shouldRetry = true;
      }
    }
  }

  const refundIds: string[] = [];
  const refundPaymentIds: string[] = [];
  let autoRefundStatus: CollisionRemediation["autoRefundStatus"] = "failed";
  let autoRefundError: string | undefined;

  try {
    let targetPaymentIds: string[] = [];
    let allAlreadyRefunded = false;

    if (input.title) {
      targetPaymentIds = [input.dodoId];
    } else if (input.eventPaymentId) {
      targetPaymentIds = [input.eventPaymentId];
    } else {
      const list = await dodoRequest(
        `/payments?subscription_id=${encodeURIComponent(input.dodoId)}&status=succeeded&page_size=10`
      );
      const items: unknown[] = Array.isArray(list?.items) ? list.items : [];
      const succeeded = items.filter(
        (item): item is { payment_id: string; status?: string; refund_status?: string | null } =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { payment_id?: unknown }).payment_id === "string" &&
          (item as { payment_id: string }).payment_id.length > 0 &&
          ((item as { status?: unknown }).status === "succeeded" ||
            (item as { status?: unknown }).status === undefined)
      );

      if (succeeded.length === 0) {
        autoRefundStatus = "not_found";
        shouldRetry = true;
      } else {
        const unrefunded = succeeded.filter((item) => item.refund_status !== "full");
        if (unrefunded.length === 0) {
          allAlreadyRefunded = true;
        } else {
          targetPaymentIds = unrefunded.map((item) => item.payment_id);
        }
      }
    }

    if (allAlreadyRefunded) {
      autoRefundStatus = "already_refunded";
    } else if (targetPaymentIds.length > 0) {
      let refundedAny = false;
      for (const paymentId of targetPaymentIds) {
        const outcome = await refundDodoPayment(paymentId, {
          placement: input.placement,
          bookingId: input.bookingId,
          reason: input.reason,
        });
        refundPaymentIds.push(paymentId);
        if (outcome.status === "refunded") {
          refundedAny = true;
          if (outcome.refundId) refundIds.push(outcome.refundId);
        }
      }
      autoRefundStatus = refundedAny ? "refunded" : "already_refunded";
    }
  } catch (error) {
    autoRefundStatus = "failed";
    autoRefundError = errorSummary(error);
    if (isTransientDodoError(error)) shouldRetry = true;
  }

  return {
    autoCancelStatus,
    ...(autoCancelError ? { autoCancelError } : {}),
    autoRefundStatus,
    ...(refundIds.length > 0 ? { autoRefundIds: refundIds } : {}),
    ...(refundPaymentIds.length > 0 ? { autoRefundPaymentIds: refundPaymentIds } : {}),
    ...(autoRefundError ? { autoRefundError } : {}),
    shouldRetry,
  };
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
  const metadataLogoPath = logoFileToPath(metadata.logo_file);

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
    if (isSuccessfulPayment && isManuallyBooked(placement.id)) {
      const remediation = await remediateCollidingPayment({
        title,
        placement: placement.id,
        bookingId: id,
        dodoId,
        eventPaymentId: data.payment_id,
        reason: "spot_manually_booked",
      });
      await recordUnmatchedSponsorPayment({
        reason: "spot_manually_booked",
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
        autoCancelStatus: remediation.autoCancelStatus,
        ...(remediation.autoCancelError ? { autoCancelError: remediation.autoCancelError } : {}),
        autoRefundStatus: remediation.autoRefundStatus,
        ...(remediation.autoRefundIds ? { autoRefundIds: remediation.autoRefundIds } : {}),
        ...(remediation.autoRefundPaymentIds
          ? { autoRefundPaymentIds: remediation.autoRefundPaymentIds }
          : {}),
        ...(remediation.autoRefundError ? { autoRefundError: remediation.autoRefundError } : {}),
        receivedAt: new Date().toISOString(),
      });
      return remediation.shouldRetry
        ? new Response("Could not finish collision remediation.", { status: 503 })
        : new Response(null, { status: 204 });
    }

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
    let shouldAutoRemediate = false;

    const result = await updateSponsorBooking(placement.id, (current) => {
      unmatchedReason = undefined;
      unmatchedCurrent = current;
      shouldAutoRemediate = false;

      if (isSuccessfulPayment) {
        const now = Date.now();

        if (current?.id === id && current.state === "ended") {
          if (typeof current.lastEventAt === "number" && eventAt <= current.lastEventAt) {
            return current;
          }
          unmatchedReason = "booking_ended";
          return current;
        }

        if (isBookingActive(current, now) && (current.id !== id || current.dodoId !== dodoId)) {
          unmatchedReason = current.id === id ? "dodo_id_mismatch" : "spot_already_booked";
          shouldAutoRemediate = true;
          return current;
        }

        const isSamePaidBooking =
          current?.state === "paid" && current.id === id && current.dodoId === dodoId;
        const resolvedLogoPath =
          (isSamePaidBooking ? current.logoPath : undefined) ??
          metadataLogoPath ??
          (current?.id === id ? current.logoPath : undefined);

        if (title) {
          if (isSamePaidBooking) {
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
            ...(resolvedLogoPath ? { logoPath: resolvedLogoPath } : {}),
            paidAt,
            endsAt,
            lastEventAt: eventAt,
          };
          return next;
        }

        // Pack subscription activation, recovery from hold, or renewal
        if (
          isSamePaidBooking &&
          typeof current.lastEventAt === "number" &&
          eventAt <= current.lastEventAt
        ) {
          return current;
        }

        const isRecovering =
          isSamePaidBooking &&
          (current.subscriptionStatus === "on_hold" || current.subscriptionStatus === "past_due");
        const paidAt =
          isSamePaidBooking &&
          typeof current.paidAt === "number" &&
          Number.isFinite(current.paidAt)
            ? current.paidAt
            : now;
        const parsedNextBilling = parseTimestamp(data.next_billing_date);
        const previousPaidThrough =
          isSamePaidBooking &&
          typeof current.paidThroughAt === "number" &&
          Number.isFinite(current.paidThroughAt)
            ? current.paidThroughAt
            : undefined;

        if (
          isSamePaidBooking &&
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
          ...(resolvedLogoPath ? { logoPath: resolvedLogoPath } : {}),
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
      if (!current || current.id !== id || current.state !== "paid") return current;
      if (typeof current.lastEventAt === "number" && eventAt < current.lastEventAt) {
        return current;
      }
      if (current.dodoId !== dodoId) return current;
      const next: PaidBooking = {
        id,
        state: "ended",
        dodoId,
        company,
        website,
        tagline,
        ...(current.logoPath ? { logoPath: current.logoPath } : {}),
        ...(current.paidAt ? { paidAt: current.paidAt } : {}),
        ...(current.paidThroughAt ? { paidThroughAt: current.paidThroughAt } : {}),
        lastEventAt: eventAt,
      };
      return next;
    });

    if (unmatchedReason) {
      const remediation = shouldAutoRemediate
        ? await remediateCollidingPayment({
            title,
            placement: placement.id,
            bookingId: id,
            dodoId,
            eventPaymentId: data.payment_id,
            reason: unmatchedReason,
          })
        : undefined;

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
        ...(remediation
          ? {
              autoCancelStatus: remediation.autoCancelStatus,
              ...(remediation.autoCancelError
                ? { autoCancelError: remediation.autoCancelError }
                : {}),
              autoRefundStatus: remediation.autoRefundStatus,
              ...(remediation.autoRefundIds ? { autoRefundIds: remediation.autoRefundIds } : {}),
              ...(remediation.autoRefundPaymentIds
                ? { autoRefundPaymentIds: remediation.autoRefundPaymentIds }
                : {}),
              ...(remediation.autoRefundError
                ? { autoRefundError: remediation.autoRefundError }
                : {}),
            }
          : {}),
        receivedAt: new Date().toISOString(),
      });
      return remediation?.shouldRetry
        ? new Response("Could not finish collision remediation.", { status: 503 })
        : new Response(null, { status: 204 });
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
