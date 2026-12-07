import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import catalog from "@winkfold/avatars/catalog";
import GardenIllustration from "@/components/garden-illustration";
import SponsorPill from "@/components/sponsor-pill";
import {
  findSponsorPlacement,
  packPlacements,
  packPrice,
  titlePlacement,
  type SponsorPlacementId,
} from "@/lib/sponsor-placements";
import {
  attemptCookieName,
  getLiveSponsors,
  getSponsorAvailability,
} from "@/lib/sponsor-store";
import { isSponsorActive } from "@/lib/title-sponsor";
import "../docs/docs.css";
import "./sponsor.css";

const titleSponsorPrice = titlePlacement.price;
const contactEmail = "adityakodez@gmail.com";

export const metadata: Metadata = {
  title: "Sponsor · Winkfold",
  description: `Become Winkfold’s Title Sponsor for ${titleSponsorPrice} for 3 months (one-time), sponsor an avatar pack for ${packPrice} per month, or offer Aditya access to your product.`,
};

const cottageGardenPlants = [
  { id: "nasturtiums", x: 65, y: 102, rootX: 88 },
  { id: "garden-sage", x: 131, y: 50, rootX: 148 },
  { id: "chamomile", x: 211, y: 97, rootX: 196 },
  { id: "pink-cosmos", x: 406, y: 43, rootX: 424 },
  { id: "rose-cosmos", x: 472, y: 62, rootX: 454 },
  { id: "trailing-nasturtiums", x: 540, y: 103, rootX: 521 },
];

function emailHref(subject: string, lines: string[]) {
  const body = lines.join("\r\n");
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const productAccessHref = emailHref("Product access for Aditya", [
  "Hi Aditya, I'd like to give you access to my product.",
  "",
  "Product name: ",
  "Website: ",
  "Access I can offer: ",
  "How to get started: ",
]);

function firstParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : Array.isArray(value) ? value[0] ?? "" : "";
}

export default async function SponsorPage({ searchParams }: PageProps<"/sponsor">) {
  const allPlacementIds: readonly SponsorPlacementId[] = [
    titlePlacement.id,
    ...packPlacements.map((pack) => pack.id),
  ];

  const [cookieStore, params] = await Promise.all([cookies(), searchParams]);
  const holderAttempts: Partial<Record<SponsorPlacementId, string>> = {};
  for (const id of allPlacementIds) {
    const attempt = cookieStore.get(attemptCookieName(id))?.value;
    if (attempt) holderAttempts[id] = attempt;
  }

  const [availability, liveSponsors] = await Promise.all([
    getSponsorAvailability(allPlacementIds, { holderAttempts }),
    getLiveSponsors(),
  ]);

  const activeTitleSponsor = isSponsorActive(liveSponsors.titleSponsor)
    ? liveSponsors.titleSponsor
    : null;
  const packSponsors = liveSponsors.packSponsors;
  const packSamples = packPlacements.map((pack) => {
    const sample = catalog.find((item) => item.id === pack.sampleId);
    if (!sample) throw new Error(`Missing sponsor pack illustration: ${pack.sampleId}`);
    return { ...pack, still: sample.still };
  });

  const checkoutParam = firstParam(params.checkout).toLowerCase();
  const statusParam = firstParam(params.status).toLowerCase();
  const returnedPlacement = findSponsorPlacement(firstParam(params.placement));
  const returnedState = returnedPlacement ? availability.states[returnedPlacement.id] : undefined;
  const isReturnedConfirmed = Boolean(
    returnedPlacement &&
      (returnedState?.status === "booked" ||
        (returnedPlacement.id === "title"
          ? Boolean(activeTitleSponsor)
          : isSponsorActive(packSponsors[returnedPlacement.id])))
  );

  let checkoutNotice: { message: string; actionHref?: string; actionLabel?: string } | null = null;
  if (checkoutParam === "cancelled" || (checkoutParam === "returned" && statusParam === "cancelled")) {
    checkoutNotice = {
      message:
        "Checkout was cancelled before payment completed. If you still hold this spot, return to your booking to resume checkout or update your details.",
      ...(returnedPlacement && !isReturnedConfirmed
        ? {
            actionHref: `/sponsor/checkout/${returnedPlacement.id}`,
            actionLabel: `Return to ${returnedPlacement.label} checkout`,
          }
        : {}),
    };
  } else if (checkoutParam === "returned") {
    if (statusParam === "failed") {
      checkoutNotice = {
        message:
          "Payment didn’t go through. Return to your booking to try again with a different payment method.",
        ...(returnedPlacement && !isReturnedConfirmed
          ? {
              actionHref: `/sponsor/checkout/${returnedPlacement.id}`,
              actionLabel: `Retry ${returnedPlacement.label} checkout`,
            }
          : {}),
      };
    } else if (isReturnedConfirmed) {
      checkoutNotice = {
        message:
          "Thanks for sponsoring Winkfold! Your payment is confirmed and your placement is now live.",
      };
    } else if (statusParam === "succeeded" || statusParam === "active") {
      checkoutNotice = {
        message:
          "Payment submitted. We’re waiting for final confirmation from Dodo — your placement will go live automatically once confirmed.",
        ...(returnedPlacement
          ? {
              actionHref: `/sponsor/checkout/${returnedPlacement.id}`,
              actionLabel: `Check ${returnedPlacement.label} booking`,
            }
          : {}),
      };
    } else {
      checkoutNotice = {
        message:
          "Your payment is still pending confirmation. Your spot remains held while Dodo finishes processing — nothing goes live until payment confirms.",
        ...(returnedPlacement
          ? {
              actionHref: `/sponsor/checkout/${returnedPlacement.id}`,
              actionLabel: `Return to ${returnedPlacement.label} checkout`,
            }
          : {}),
      };
    }
  }

  const titleState = availability.states[titlePlacement.id];

  return (
    <main className="wf-docs wf-sponsor">
      <header className="wf-docs-intro">
        <h1 className="wf-docs-title">Sponsor Winkfold</h1>
        <p className="wf-docs-summary">
          Support Winkfold and get your product in front of people browsing for avatars.
        </p>
      </header>

      {checkoutNotice && (
        <div className="wf-sponsor-notice" role="status">
          <p>{checkoutNotice.message}</p>
          {checkoutNotice.actionHref && checkoutNotice.actionLabel && (
            <Link href={checkoutNotice.actionHref} className="wf-docs-link">
              {checkoutNotice.actionLabel} <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}

      {!availability.ok && (
        <div className="wf-sponsor-notice" role="status">
          <p>
            Spot availability couldn’t be verified right now. Please refresh in a moment to check
            open placements.
          </p>
        </div>
      )}

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="title-sponsor">
          <div className="wf-sponsor-heading">
            <h2 id="title-sponsor" className="wf-docs-section-title">Title Sponsor</h2>
            <span className="wf-sponsor-price"><strong>{titleSponsorPrice}</strong> / 3 months</span>
          </div>
          <p className="wf-docs-lead">
            One-time payment for 3 calendar months, no auto-renew. Your mark and brand name are
            featured as Winkfold’s primary supporter across the site, with your one-line tagline
            shown in full on /docs, /library, and /sponsor:
          </p>
          <ul className="wf-sponsor-perks">
            <li>Home hero, directly above the headline (mark &amp; brand name)</li>
            <li>Top of the <Link href="/docs" className="wf-docs-link">docs</Link> and <Link href="/library" className="wf-docs-link">library</Link> pages (mark, brand name, and visible tagline)</li>
            <li>Featured as the active Title Sponsor on <Link href="/sponsor" className="wf-docs-link">/sponsor</Link></li>
          </ul>
          {activeTitleSponsor ? (
            <div className="wf-sponsor-active-title">
              <SponsorPill
                sponsor={activeTitleSponsor}
                label="Currently sponsored by"
                variant="banner"
              />
            </div>
          ) : titleState.status === "booked" ? (
            <p className="wf-docs-lead">The Title Sponsor spot is currently booked.</p>
          ) : titleState.status === "unknown" ? (
            <p className="wf-docs-lead">
              Title Sponsor availability couldn’t be verified right now. Refresh in a moment to check.
            </p>
          ) : titleState.status === "held" && titleState.isCurrentHolder ? (
            <Link className="wf-sponsor-slot" href="/sponsor/checkout/title">
              <span>Resume your Title Sponsor checkout{"\u00a0"}<span aria-hidden="true">↗</span></span>
            </Link>
          ) : titleState.status === "held" ? (
            <span className="wf-sponsor-slot wf-sponsor-slot-booked">
              <span>Title Sponsor</span>
              <small>Checkout in progress</small>
            </span>
          ) : (
            <Link className="wf-sponsor-slot" href="/sponsor/checkout/title">
              <span>Become the Title Sponsor{"\u00a0"}<span aria-hidden="true">↗</span></span>
            </Link>
          )}
        </section>

        <section className="wf-docs-section" aria-labelledby="sponsor-packs">
          <div className="wf-sponsor-heading">
            <h2 id="sponsor-packs" className="wf-docs-section-title">Pick a pack</h2>
            <span className="wf-sponsor-price"><strong>{packPrice}</strong> / month</span>
          </div>
          <p className="wf-docs-lead">
            Adopt one of the four avatar packs. All four packs appear together near the top of{" "}
            <Link href="/library" className="wf-docs-link">/library</Link>, plus inside their own
            pack section and in <Link href="/docs#subpaths" className="wf-docs-link">/docs</Link>:
          </p>
          <ul className="wf-sponsor-perks">
            <li>In the 4-pack preview grid at the top of <Link href="/library" className="wf-docs-link">/library</Link> (mark &amp; brand name — 4 across on desktop, 2×2 on mobile)</li>
            <li>Featured sponsor card with your mark, brand name, and visible tagline inside your pack’s grid on <Link href="/library" className="wf-docs-link">/library</Link>, plus beside its heading and ZIP download</li>
            <li>Next to your pack in the <Link href="/docs#subpaths" className="wf-docs-link">/docs</Link> subpaths list (mark &amp; brand name)</li>
          </ul>
          <ul className="wf-sponsor-slots">
            {packSamples.map((pack) => {
              const activePackSponsor = isSponsorActive(packSponsors[pack.id])
                ? packSponsors[pack.id]
                : undefined;
              const packState = availability.states[pack.id];
              const illustration = (
                <span className="wf-sponsor-pack">
                  <Image src={pack.still} alt="" width={24} height={24} />
                  {pack.label}
                </span>
              );
              return (
                <li key={pack.id}>
                  {activePackSponsor ? (
                    <a
                      href={activePackSponsor.href}
                      target="_blank"
                      rel="sponsored noopener noreferrer"
                      className="wf-sponsor-slot wf-sponsor-slot-active"
                      title={
                        activePackSponsor.tagline
                          ? `${pack.label} · ${activePackSponsor.name} — ${activePackSponsor.tagline}`
                          : `${pack.label} · Sponsored by ${activePackSponsor.name}`
                      }
                      aria-label={`${pack.label} pack, sponsored by ${activePackSponsor.name}`}
                    >
                      <span className="wf-sponsor-slot-brand">
                        {activePackSponsor.logo && (
                          <Image
                            src={activePackSponsor.logo}
                            alt=""
                            width={22}
                            height={22}
                            unoptimized={activePackSponsor.logo.startsWith("/api/")}
                            className="wf-sponsor-slot-brand-mark"
                          />
                        )}
                        <span>{activePackSponsor.name}</span>
                        <svg
                          className="wf-sponsor-slot-arrow"
                          viewBox="0 0 12 12"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25"
                            stroke="currentColor"
                            strokeWidth="1.45"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </a>
                  ) : packState.status === "booked" ? (
                    <span className="wf-sponsor-slot wf-sponsor-slot-booked">
                      {illustration}
                      <small>Booked</small>
                    </span>
                  ) : packState.status === "unknown" ? (
                    <span className="wf-sponsor-slot wf-sponsor-slot-booked">
                      {illustration}
                      <small>Availability unavailable</small>
                    </span>
                  ) : packState.status === "held" && packState.isCurrentHolder ? (
                    <Link
                      className="wf-sponsor-slot"
                      href={`/sponsor/checkout/${pack.id}`}
                      aria-label={`Resume ${pack.label} checkout`}
                    >
                      {illustration}
                      <span className="wf-sponsor-slot-placeholder" aria-hidden="true">
                        Resume {pack.label} checkout ↗
                      </span>
                    </Link>
                  ) : packState.status === "held" ? (
                    <span className="wf-sponsor-slot wf-sponsor-slot-booked">
                      {illustration}
                      <small>Checkout in progress</small>
                    </span>
                  ) : (
                    <Link
                      className="wf-sponsor-slot"
                      href={`/sponsor/checkout/${pack.id}`}
                      aria-label={`Sponsor ${pack.label}`}
                    >
                      {illustration}
                      <span className="wf-sponsor-slot-placeholder" aria-hidden="true">
                        + Sponsor {pack.label}
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="wf-docs-lead">
            One sponsor per pack, cancel anytime from your Dodo billing link or email{" "}
            <a href={`mailto:${contactEmail}`} className="wf-docs-link">
              {contactEmail}
            </a>
            . We display your square mark alongside your brand name so it stays crisp in both light
            and dark mode.
          </p>
        </section>

        <section className="wf-docs-section" aria-labelledby="product-access">
          <div className="wf-sponsor-heading">
            <h2 id="product-access" className="wf-docs-section-title">Give me a product to try</h2>
            <span className="wf-sponsor-price">Free</span>
          </div>
          <p className="wf-docs-lead">
            If you’re building something I might use, send me a link and offer a trial, subscription, or license.
          </p>
          <ul className="wf-sponsor-slots">
            <li>
              <a href={productAccessHref} className="wf-sponsor-slot">
                <span>Offer product access{"\u00a0"}<span aria-hidden="true">↗</span></span>
              </a>
            </li>
            <li>
              <a href="https://talvess.app" className="wf-sponsor-slot">
                <span>
                  <Image src="/talvess-logo.svg" alt="" width={25} height={20} />
                  Talvess
                </span>
              </a>
            </li>
          </ul>
        </section>
      </div>
      <footer aria-label="Cottage garden">
        <GardenIllustration
          source="/sponsor-cottage-garden.svg"
          viewBox="0 0 600 156"
          plants={cottageGardenPlants}
          foreground="watering-can"
        />
      </footer>
    </main>
  );
}
