import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isCheckoutUrl } from "@/lib/sponsor-payments";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import {
  attemptCookieName,
  getSponsorAvailability,
  inspectDodoCheckoutSession,
  readSponsorBooking,
} from "@/lib/sponsor-store";
import SponsorForm from "./sponsor-form";
import "../../../docs/docs.css";
import "../../sponsor.css";
import "./checkout.css";

export const metadata: Metadata = {
  title: "Sponsor checkout · Winkfold",
  robots: { index: false },
};

type HolderSessionState = "resumable" | "retryable" | "processing" | "unknown";

async function inspectHolderSession(
  placementId: Parameters<typeof readSponsorBooking>[0],
  holderAttempt: string
): Promise<{ state: HolderSessionState; resumeUrl?: string }> {
  try {
    const booking = await readSponsorBooking(placementId);
    if (!booking || booking.state !== "pending" || booking.attempt !== holderAttempt) {
      return { state: "unknown" };
    }
    const sessionState = await inspectDodoCheckoutSession(
      booking.sessionId,
      booking.expiresAt,
      Date.now()
    );
    if (sessionState === "terminated" || sessionState === "expired_unpaid") {
      return { state: "retryable" };
    }
    if (sessionState === "open_unpaid") {
      return {
        state: "resumable",
        resumeUrl: isCheckoutUrl(booking.checkoutUrl) ? booking.checkoutUrl : undefined,
      };
    }
    if (sessionState === "in_progress_or_paid") return { state: "processing" };
    return { state: "unknown" };
  } catch {
    return { state: "unknown" };
  }
}

export default async function SponsorCheckoutPage({
  params,
}: PageProps<"/sponsor/checkout/[placement]">) {
  const { placement: id } = await params;
  const placement = findSponsorPlacement(id);
  if (!placement) notFound();

  const cookieStore = await cookies();
  const holderAttempt = cookieStore.get(attemptCookieName(placement.id))?.value;
  const availability = await getSponsorAvailability([placement.id], {
    holderAttempts: holderAttempt ? { [placement.id]: holderAttempt } : undefined,
    fresh: true,
  });
  const state = availability.states[placement.id];

  // Inspect the holder's session even after the local hold expires: Dodo may
  // still be processing a payment, and the form must not be shown in that case.
  const holderSession =
    holderAttempt && state.status !== "booked" && state.status !== "unknown"
      ? await inspectHolderSession(placement.id, holderAttempt)
      : null;

  return (
    <main className="wf-docs wf-checkout">
      <Link href="/sponsor" className="wf-checkout-back">
        <span aria-hidden="true">←</span> Sponsor
      </Link>
      <header className="wf-checkout-header">
        <div className="wf-checkout-heading">
          <h1>
            {placement.id === "title" ? "Become the Title Sponsor" : `Sponsor ${placement.label}`}
          </h1>
          <span className="wf-sponsor-price">
            <strong>{placement.price}</strong> {placement.term}
          </span>
        </div>
        <p>
          {placement.id === "title"
            ? "One-time payment for 3 calendar months (no auto-renew). Your mark and brand name appear in the home hero, with your tagline at the top of /docs and /library and on /sponsor."
            : `Monthly sponsorship, cancel anytime. Your mark and brand name appear in the 4-pack preview near the top of /library and in /docs, with your tagline on a featured card inside ${placement.label}.`}
        </p>
      </header>

      {state.status === "booked" ? (
        <p role="status" className="wf-checkout-error">
          This sponsor spot is already booked.
        </p>
      ) : state.status === "unknown" ? (
        <p role="status" className="wf-checkout-error">
          We couldn’t verify availability for this spot right now. Please refresh in a moment and
          try again.
        </p>
      ) : state.status === "held" && !state.isCurrentHolder ? (
        <p role="status" className="wf-checkout-status">
          This sponsor spot currently has a checkout in progress. Check back later if the
          reservation expires.
        </p>
      ) : holderSession?.state === "processing" ? (
        <p role="status" className="wf-checkout-status">
          Your payment for this spot is already processing or confirmed. Your placement will go live
          automatically once confirmation completes.
        </p>
      ) : (
        <>
          {state.status === "held" && state.isCurrentHolder && (
            <div className="wf-checkout-hold-banner" role="status">
              {holderSession?.state === "retryable" ? (
                <p>
                  Your previous payment attempt didn’t complete. Your spot is still held — review or
                  edit your details below and submit to start a fresh checkout.
                </p>
              ) : holderSession?.state === "resumable" && holderSession.resumeUrl ? (
                <>
                  <p>
                    You have an active checkout hold for this spot. Resume your existing checkout,
                    or edit your details below to open a fresh one.
                  </p>
                  <a href={holderSession.resumeUrl} className="wf-checkout-resume">
                    Resume existing checkout <span aria-hidden="true">↗</span>
                  </a>
                </>
              ) : (
                <p>
                  You have a checkout hold in progress for this spot. Submit below to continue or
                  update your details.
                </p>
              )}
            </div>
          )}
          <SponsorForm
            placement={placement.id}
            existingLogoUrl={state.isCurrentHolder ? state.existingLogoUrl : undefined}
            submitLabel={
              state.status === "held" && state.isCurrentHolder
                ? holderSession?.state === "retryable"
                  ? "Try checkout again"
                  : "Update & open checkout"
                : "Continue to checkout"
            }
          />
        </>
      )}
    </main>
  );
}
