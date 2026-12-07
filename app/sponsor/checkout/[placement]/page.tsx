import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isManuallyBooked } from "@/lib/sponsor-payments";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import { bookedSponsorPlacements } from "@/lib/sponsor-store";
import SponsorForm from "./sponsor-form";
import "../../../docs/docs.css";
import "../../sponsor.css";
import "./checkout.css";

export const metadata: Metadata = {
  title: "Sponsor checkout · Winkfold",
  robots: { index: false },
};

export default async function SponsorCheckoutPage({ params }: PageProps<"/sponsor/checkout/[placement]">) {
  const { placement: id } = await params;
  const placement = findSponsorPlacement(id);
  if (!placement) notFound();

  const booked = isManuallyBooked(placement.id) ||
    (await bookedSponsorPlacements([placement.id])).includes(placement.id);

  return (
    <main className="wf-docs wf-checkout">
      <Link href="/sponsor" className="wf-checkout-back">
        <span aria-hidden="true">←</span> Sponsor
      </Link>
      <header className="wf-checkout-header">
        <div className="wf-checkout-heading">
          <h1>{placement.id === "title" ? "Become the Title Sponsor" : `Sponsor ${placement.label}`}</h1>
          <span className="wf-sponsor-price"><strong>{placement.price}</strong> {placement.term}</span>
        </div>
        <p>
          {placement.id === "title"
            ? "One-time payment for 3 months (no auto-renew). Your mark, name, and tagline appear in the home hero, top of /docs and /library, and the README."
            : `Monthly sponsorship, cancel anytime. Your mark, name, and tagline appear above the fold on /library, beside ${placement.label}, and in /docs.`}
        </p>
      </header>
      {booked
        ? <p role="status" className="wf-checkout-error">This sponsor spot is already booked.</p>
        : <SponsorForm placement={placement.id} />}
    </main>
  );
}
