import { Webhook } from "standardwebhooks";
import { DodoApiError, dodoRequest, isManuallyBooked, sponsorPaymentMode, sponsorProductId, sponsorSource } from "@/lib/sponsor-payments";
import { findSponsorPlacement, type SponsorPlacementId } from "@/lib/sponsor-placements";
import {
  addCalendarMonths, isBookingActive, logoFileToPath, recordUnmatchedSponsorPayment,
  revalidateSponsorPages, SUBSCRIPTION_GRACE_PERIOD_MS, TITLE_SPONSOR_MONTHS, updateSponsorBooking,
  type Booking, type PaidBooking, type UnmatchedSponsorPayment,
} from "@/lib/sponsor-store";
import { methodNotAllowed, withNoIndex } from "@/lib/seo";

export const runtime = "nodejs";

export function GET() {
  return methodNotAllowed();
}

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

const parseTs = (v: unknown) => { if (typeof v !== "string" || !v.trim()) return undefined; const p = Date.parse(v); return Number.isFinite(p) ? p : undefined; };
const parseWebhookTs = (h: string | null) => { const s = h ? Number(h) : NaN; return Number.isFinite(s) && s > 0 ? s * 1000 : undefined; };
const isTransient = (e: unknown) => !(e instanceof DodoApiError && e.status >= 400 && e.status < 500);
const isConflictMatch = (e: unknown, re: RegExp) => e instanceof DodoApiError && (e.status === 400 || e.status === 409 || e.status === 422) && re.test(e.body);
const errSummary = (e: unknown) => (e instanceof DodoApiError ? (e.body ? `${e.message}: ${e.body}` : e.message) : e instanceof Error ? e.message : String(e));

async function refundDodoPayment(paymentId: string, context: { placement: SponsorPlacementId; bookingId: string; reason: string }): Promise<{ status: "refunded" | "already_refunded"; refundId?: string }> {
  const existing = await dodoRequest(`/payments/${encodeURIComponent(paymentId)}`, { allowNotFound: true });
  if (existing?.refund_status === "full") return { status: "already_refunded" };
  try {
    const refund = await dodoRequest("/refunds", {
      method: "POST",
      body: JSON.stringify({
        payment_id: paymentId,
        reason: "Sponsor placement was already booked by another buyer before checkout completed.",
        metadata: { source: sponsorSource, placement: context.placement, booking_id: context.bookingId, collision_reason: context.reason },
      }),
    });
    return { status: "refunded", refundId: typeof refund?.refund_id === "string" ? refund.refund_id : undefined };
  } catch (e) {
    if (isConflictMatch(e, /already\s+refund/i)) return { status: "already_refunded" };
    throw e;
  }
}

async function remediateCollidingPayment(input: {
  title: boolean; placement: SponsorPlacementId; bookingId: string; dodoId: string; eventPaymentId?: string; reason: string;
}): Promise<CollisionRemediation> {
  let autoCancelStatus: CollisionRemediation["autoCancelStatus"] = input.title ? "skipped" : "failed";
  let autoCancelError: string | undefined;
  let shouldRetry = false;

  if (!input.title) {
    try {
      const sub = await dodoRequest(`/subscriptions/${encodeURIComponent(input.dodoId)}`, { allowNotFound: true });
      if (!sub || sub.status === "cancelled" || sub.status === "expired" || sub.status === "failed") {
        autoCancelStatus = "already_ended";
      } else {
        await dodoRequest(`/subscriptions/${encodeURIComponent(input.dodoId)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "cancelled", cancellation_comment: "Auto-cancelled: sponsor placement was already booked by another buyer." }),
        });
        autoCancelStatus = "cancelled";
      }
    } catch (e) {
      if (isConflictMatch(e, /already\s+(cancel|ended|expired)/i)) autoCancelStatus = "already_ended";
      else { autoCancelStatus = "failed"; autoCancelError = errSummary(e); if (isTransient(e)) shouldRetry = true; }
    }
  }

  const refundIds: string[] = [];
  const refundPaymentIds: string[] = [];
  let autoRefundStatus: CollisionRemediation["autoRefundStatus"] = "failed";
  let autoRefundError: string | undefined;

  try {
    let targetIds: string[] = [];
    let allAlreadyRefunded = false;
    if (input.title) targetIds = [input.dodoId];
    else if (input.eventPaymentId) targetIds = [input.eventPaymentId];
    else {
      const list = await dodoRequest(`/payments?subscription_id=${encodeURIComponent(input.dodoId)}&status=succeeded&page_size=10`);
      const items: unknown[] = Array.isArray(list?.items) ? list.items : [];
      const succeeded = items.filter((it): it is { payment_id: string; status?: string; refund_status?: string | null } =>
        typeof it === "object" && it !== null && typeof (it as { payment_id?: unknown }).payment_id === "string" &&
        ((it as { status?: unknown }).status === undefined || (it as { status?: unknown }).status === "succeeded")
      );
      if (!succeeded.length) { autoRefundStatus = "not_found"; shouldRetry = true; }
      else {
        const unrefunded = succeeded.filter((i) => i.refund_status !== "full");
        if (!unrefunded.length) allAlreadyRefunded = true;
        else targetIds = unrefunded.map((i) => i.payment_id);
      }
    }

    if (allAlreadyRefunded) autoRefundStatus = "already_refunded";
    else if (targetIds.length) {
      const settled = await Promise.allSettled(
        targetIds.map((pid) => refundDodoPayment(pid, { placement: input.placement, bookingId: input.bookingId, reason: input.reason }).then((o) => ({ pid, ...o })))
      );
      let refundedAny = false;
      const errors: string[] = [];
      for (const r of settled) {
        if (r.status === "fulfilled") {
          refundPaymentIds.push(r.value.pid);
          if (r.value.status === "refunded") { refundedAny = true; if (r.value.refundId) refundIds.push(r.value.refundId); }
        } else {
          errors.push(errSummary(r.reason));
          if (isTransient(r.reason)) shouldRetry = true;
        }
      }
      if (errors.length) { autoRefundStatus = "failed"; autoRefundError = errors.join("; "); }
      else autoRefundStatus = refundedAny ? "refunded" : "already_refunded";
    }
  } catch (e) {
    autoRefundStatus = "failed"; autoRefundError = errSummary(e); if (isTransient(e)) shouldRetry = true;
  }

  return {
    autoCancelStatus,
    ...(autoCancelError ? { autoCancelError } : {}),
    autoRefundStatus,
    ...(refundIds.length ? { autoRefundIds: refundIds } : {}),
    ...(refundPaymentIds.length ? { autoRefundPaymentIds: refundPaymentIds } : {}),
    ...(autoRefundError ? { autoRefundError } : {}),
    shouldRetry,
  };
}

export async function POST(request: Request) {
  return withNoIndex(await handleWebhook(request));
}

async function handleWebhook(request: Request) {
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
  } catch { return new Response("Invalid webhook signature.", { status: 400 }); }

  const { data, type } = event ?? {};
  const metadata = data?.metadata;
  if (!data || !type || metadata?.source !== sponsorSource) return new Response(null, { status: 204 });

  const placement = findSponsorPlacement(metadata.placement);
  const id = metadata.booking_id;
  if (!placement || !id) return new Response("Invalid sponsor booking.", { status: 400 });

  const title = placement.id === "title";
  const payment = title && type === "payment.succeeded" && data.status === "succeeded";
  const activation = !title && type === "subscription.active" && data.status === "active";
  const renewal = !title && type === "subscription.renewed" && (data.status === "active" || data.status === undefined);
  const hold = !title && (
    (type === "subscription.on_hold" && (data.status === "on_hold" || data.status === undefined)) ||
    (type === "subscription.past_due" && (data.status === "past_due" || data.status === undefined))
  );
  const ended = !title && (type === "subscription.cancelled" || type === "subscription.expired" || type === "subscription.failed");
  if (!payment && !activation && !renewal && !hold && !ended) return new Response(null, { status: 204 });

  const productId = sponsorProductId(placement.id);
  if (!productId) return new Response("Sponsor product unavailable.", { status: 503 });
  const dodoId = title ? data.payment_id : data.subscription_id;
  const correctProduct = title
    ? data.product_cart?.length === 1 && data.product_cart[0].product_id === productId && data.product_cart[0].quantity === 1
    : data.product_id === productId;
  if (!dodoId || !correctProduct) return new Response("Sponsor product mismatch.", { status: 400 });

  const { company, website, tagline } = metadata;
  if (!company || !website || !tagline) return new Response("Missing sponsor details.", { status: 400 });
  const metadataLogoPath = logoFileToPath(metadata.logo_file);

  const receivedAt = Date.now();
  const eventAt = Math.min(parseTs(event.timestamp) ?? parseWebhookTs(webhookTimestamp) ?? receivedAt, receivedAt);
  const isSuccess = payment || activation || renewal;

  const handleUnmatched = async (reason: string, autoRemediate: boolean, current?: Booking) => {
    const rem = autoRemediate
      ? await remediateCollidingPayment({ title, placement: placement.id, bookingId: id, dodoId, eventPaymentId: data.payment_id, reason })
      : undefined;
    await recordUnmatchedSponsorPayment({
      reason, mode, placement: placement.id, bookingId: id, dodoId,
      checkoutSessionId: data.checkout_session_id, eventType: type, eventStatus: data.status,
      company, website, tagline,
      ...(current ? { currentBookingId: current.id, currentBookingState: current.state } : {}),
      ...(rem ? {
        autoCancelStatus: rem.autoCancelStatus,
        ...(rem.autoCancelError ? { autoCancelError: rem.autoCancelError } : {}),
        autoRefundStatus: rem.autoRefundStatus,
        ...(rem.autoRefundIds ? { autoRefundIds: rem.autoRefundIds } : {}),
        ...(rem.autoRefundPaymentIds ? { autoRefundPaymentIds: rem.autoRefundPaymentIds } : {}),
        ...(rem.autoRefundError ? { autoRefundError: rem.autoRefundError } : {}),
      } : {}),
      receivedAt: new Date().toISOString(),
    });
    return rem?.shouldRetry ? new Response("Could not finish collision remediation.", { status: 503 }) : new Response(null, { status: 204 });
  };

  try {
    if (isSuccess && isManuallyBooked(placement.id)) return await handleUnmatched("spot_manually_booked", true);

    if (ended) {
      const sub = await dodoRequest(`/subscriptions/${encodeURIComponent(dodoId)}`, { allowNotFound: true });
      if (sub && sub.status !== "cancelled" && sub.status !== "expired" && sub.status !== "failed") return new Response(null, { status: 204 });
    }

    let unmatchedReason: string | undefined;
    let unmatchedCurrent: Booking | undefined;
    let shouldRemediate = false;

    const result = await updateSponsorBooking(placement.id, (current) => {
      unmatchedReason = undefined; unmatchedCurrent = current; shouldRemediate = false;

      if (isSuccess) {
        const now = Date.now();
        if (current?.id === id && current.state === "ended") {
          if (typeof current.lastEventAt === "number" && eventAt <= current.lastEventAt) return current;
          unmatchedReason = "booking_ended";
          return current;
        }
        if (isBookingActive(current, now) && (current.id !== id || current.dodoId !== dodoId)) {
          unmatchedReason = current.id === id ? "dodo_id_mismatch" : "spot_already_booked";
          shouldRemediate = true;
          return current;
        }

        const samePaid = current?.state === "paid" && current.id === id && current.dodoId === dodoId;
        const logoPath = (samePaid ? current.logoPath : undefined) ?? metadataLogoPath ?? (current?.id === id ? current.logoPath : undefined);
        const base = { id, state: "paid" as const, dodoId, company, website, tagline, ...(logoPath ? { logoPath } : {}), lastEventAt: eventAt };

        if (title) return samePaid ? current : { ...base, paidAt: now, endsAt: addCalendarMonths(now, TITLE_SPONSOR_MONTHS) };
        if (samePaid && typeof current.lastEventAt === "number" && eventAt <= current.lastEventAt) return current;

        const recovering = samePaid && (current.subscriptionStatus === "on_hold" || current.subscriptionStatus === "past_due");
        const paidAt = samePaid && typeof current.paidAt === "number" && Number.isFinite(current.paidAt) ? current.paidAt : now;
        const parsedNext = parseTs(data.next_billing_date);
        const prevThrough = samePaid && typeof current.paidThroughAt === "number" && Number.isFinite(current.paidThroughAt) ? current.paidThroughAt : undefined;
        if (samePaid && !renewal && !recovering && prevThrough !== undefined && prevThrough > now && (parsedNext === undefined || parsedNext <= prevThrough)) {
          return current;
        }
        const candidate = parsedNext !== undefined && parsedNext > now ? parsedNext : addCalendarMonths(Math.max(prevThrough ?? paidAt, now), 1);
        return { ...base, paidAt, paidThroughAt: Math.max(prevThrough ?? 0, candidate), subscriptionStatus: "active" };
      }

      if (hold) {
        if (!current || current.id !== id || current.state !== "paid" || current.dodoId !== dodoId) return current;
        if (typeof current.lastEventAt === "number" && eventAt < current.lastEventAt) return current;
        const holdStartedAt = current.holdStartedAt ?? Date.now();
        const defGrace = holdStartedAt + SUBSCRIPTION_GRACE_PERIOD_MS;
        const evGrace = parseTs(data.past_due_ends_at) ?? parseTs(data.expires_at);
        const evThrough = parseTs(data.next_billing_date);
        const paidThroughAt = evThrough !== undefined && current.paidThroughAt !== undefined ? Math.max(evThrough, current.paidThroughAt) : evThrough ?? current.paidThroughAt;
        return {
          ...current,
          subscriptionStatus: type === "subscription.past_due" ? "past_due" : "on_hold",
          holdStartedAt,
          graceEndsAt: evGrace ? Math.min(defGrace, evGrace) : defGrace,
          ...(paidThroughAt ? { paidThroughAt } : {}),
          lastEventAt: eventAt,
        } satisfies PaidBooking;
      }

      if (!current || current.id !== id || current.state !== "paid" || current.dodoId !== dodoId) return current;
      if (typeof current.lastEventAt === "number" && eventAt < current.lastEventAt) return current;
      return {
        id, state: "ended", dodoId, company, website, tagline,
        ...(current.logoPath ? { logoPath: current.logoPath } : {}),
        ...(current.paidAt ? { paidAt: current.paidAt } : {}),
        ...(current.paidThroughAt ? { paidThroughAt: current.paidThroughAt } : {}),
        lastEventAt: eventAt,
      } satisfies PaidBooking;
    });

    if (unmatchedReason) return await handleUnmatched(unmatchedReason, shouldRemediate, unmatchedCurrent);
    if (result.updated) { try { revalidateSponsorPages(placement.id); } catch {} }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Sponsor webhook could not update GitHub", error);
    return new Response("Could not record sponsor booking.", { status: 503 });
  }
}
