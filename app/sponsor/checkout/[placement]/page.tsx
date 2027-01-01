import type { Metadata } from "next";
import IntentLink from "@/components/intent-link";
import { notFound } from "next/navigation";
import LinkArrow from "@/components/link-arrow";
import SponsorGardenFooter from "@/components/sponsor-garden-footer";
import { findSponsorPlacement } from "@/lib/sponsor-placements";
import { getSponsorAvailability } from "@/lib/sponsor-store";
import SponsorForm from "./sponsor-form";
import "../../../docs/intro.css";
import "../../sponsor-price.css";
import "@/components/garden-illustration.css";
import "./checkout.css";

type CheckoutProps = PageProps<"/sponsor/checkout/[placement]">;

async function getPlacement({ params }: CheckoutProps) {
  const placement = findSponsorPlacement((await params).placement);
  if (!placement) notFound();
  return placement;
}

export async function generateMetadata(props: CheckoutProps): Promise<Metadata> {
  await getPlacement(props);
  return {
    title: "Sponsor Checkout",
    description: "Complete your Winkfold Title Sponsor or Avatar Pack sponsorship booking.",
    robots: { index: false, follow: false },
  };
}

export default async function SponsorCheckoutPage(props: CheckoutProps) {
  const placement = await getPlacement(props);
  const availability = await getSponsorAvailability([placement.id], { fresh: true });
  const state = availability.states[placement.id];

  return (
    <main className="wf-docs wf-checkout">
      <IntentLink href="/sponsor" className="wf-checkout-back">
        <LinkArrow direction="left" /> Sponsor
      </IntentLink>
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
            : `Monthly sponsorship, cancel anytime. Your mark and name appear in the Library bottom bar, beside the ${placement.label} heading, and in the Docs playground and subpaths list. Your featured card in the pack includes your tagline.`}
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
      ) : (
        <SponsorForm placement={placement.id} />
      )}
      <SponsorGardenFooter />
    </main>
  );
}
