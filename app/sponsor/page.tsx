import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import catalog from "@winkfold/avatars/catalog";
import GardenIllustration from "@/components/garden-illustration";
import SponsorPill from "@/components/sponsor-pill";
import { packPlacements, packPrice, titlePlacement } from "@/lib/sponsor-placements";
import { bookedSponsorPlacements, getLiveSponsors } from "@/lib/sponsor-store";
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

export default async function SponsorPage({ searchParams }: PageProps<"/sponsor">) {
  const [bookedPlacements, liveSponsors, params] = await Promise.all([
    bookedSponsorPlacements([titlePlacement.id, ...packPlacements.map((pack) => pack.id)]),
    getLiveSponsors(),
    searchParams,
  ]);
  const booked = new Set(bookedPlacements);
  const activeTitleSponsor = isSponsorActive(liveSponsors.titleSponsor)
    ? liveSponsors.titleSponsor
    : null;
  const packSponsors = liveSponsors.packSponsors;
  const packSamples = packPlacements.map((pack) => {
    const sample = catalog.find((item) => item.id === pack.sampleId);
    if (!sample) throw new Error(`Missing sponsor pack illustration: ${pack.sampleId}`);
    return { ...pack, still: sample.still };
  });

  return (
    <main className="wf-docs wf-sponsor">
      <header className="wf-docs-intro">
        <h1 className="wf-docs-title">Sponsor Winkfold</h1>
        <p className="wf-docs-summary">
          Support Winkfold and get your product in front of people browsing for avatars.
        </p>
      </header>

      {params.checkout === "returned" && (
        <p className="wf-sponsor-notice" role="status">
          {params.status === "failed"
            ? "Payment didn’t go through. Open the sponsor spot to try again."
            : "Thanks for sponsoring Winkfold! Your brand goes live across the site automatically once payment confirms."}
        </p>
      )}
      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="title-sponsor">
          <div className="wf-sponsor-heading">
            <h2 id="title-sponsor" className="wf-docs-section-title">Title Sponsor</h2>
            <span className="wf-sponsor-price"><strong>{titleSponsorPrice}</strong> / 3 months</span>
          </div>
          <p className="wf-docs-lead">
            One-time payment, no auto-renew. Your mark, brand name, and one-line tagline are
            featured as Winkfold’s primary supporter across the site:
          </p>
          <ul className="wf-sponsor-perks">
            <li>Home hero, directly above the headline</li>
            <li>Top of the <Link href="/docs" className="wf-docs-link">docs</Link> and <Link href="/library" className="wf-docs-link">library</Link> pages (with your tagline)</li>
            <li>Top of the GitHub and npm README</li>
          </ul>
          {activeTitleSponsor ? (
            <div className="wf-sponsor-active-title">
              <SponsorPill
                sponsor={activeTitleSponsor}
                label="Currently sponsored by"
                variant="banner"
              />
            </div>
          ) : booked.has(titlePlacement.id) ? (
            <p className="wf-docs-lead">The Title Sponsor spot is currently booked.</p>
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
            Adopt one of the four avatar packs. All four packs get equal top-of-page visibility,
            so no pack is hidden at the bottom:
          </p>
          <ul className="wf-sponsor-perks">
            <li>Above the fold in the 4-pack preview row on <Link href="/library" className="wf-docs-link">/library</Link></li>
            <li>Beside your pack’s heading and ZIP download in <Link href="/library" className="wf-docs-link">/library</Link></li>
            <li>Next to your pack in the <Link href="/docs#subpaths" className="wf-docs-link">/docs</Link> subpaths list</li>
          </ul>
          <ul className="wf-sponsor-slots">
            {packSamples.map((pack) => {
              const activePackSponsor = isSponsorActive(packSponsors[pack.id])
                ? packSponsors[pack.id]
                : undefined;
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
                  ) : booked.has(pack.id) ? (
                    <span className="wf-sponsor-slot wf-sponsor-slot-booked">{illustration}<small>Booked</small></span>
                  ) : (
                    <Link className="wf-sponsor-slot" href={`/sponsor/checkout/${pack.id}`} aria-label={`Sponsor ${pack.label}`}>
                      {illustration}
                      <span className="wf-sponsor-slot-placeholder" aria-hidden="true">+ Sponsor {pack.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="wf-docs-lead">
            One sponsor per pack, cancel anytime. We display your square mark alongside your brand name
            so it stays crisp in both light and dark mode.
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
