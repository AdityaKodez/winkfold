import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import catalog from "@winkfold/avatars/catalog";
import GardenIllustration from "@/components/garden-illustration";
import { PACKS } from "@/lib/avatar-packs";
import { titleSponsor } from "@/lib/title-sponsor";
import "../docs/docs.css";
import "./sponsor.css";

const packPrice = "$9";
const titleSponsorPrice = "$49";
const contactEmail = "adityakodez@gmail.com";

export const metadata: Metadata = {
  title: "Sponsor · Winkfold",
  description: `Sponsor an avatar pack for ${packPrice} per month, become the navbar’s Title Sponsor for ${titleSponsorPrice} once, or offer Aditya access to your product.`,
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

function sponsorInquiry(placement: string, price: string) {
  return emailHref(`Winkfold sponsorship · ${placement}`, [
    `Hi Aditya, I'd like to book ${placement} for ${price}.`,
    "",
    "Project name: ",
    "Website: ",
    "Logo link: ",
    "One-line description: ",
  ]);
}

const productAccessHref = emailHref("Product access for Aditya", [
  "Hi Aditya, I'd like to give you access to my product.",
  "",
  "Product name: ",
  "Website: ",
  "Access I can offer: ",
  "How to get started: ",
]);

export default function SponsorPage() {
  return (
    <main className="wf-docs wf-sponsor">
      <header className="wf-docs-intro">
        <h1 className="wf-docs-title">Sponsor Winkfold</h1>
        <p className="wf-docs-summary">
          Support Winkfold and get your product in front of people browsing for avatars.
        </p>
      </header>

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="title-sponsor">
          <div className="wf-sponsor-heading">
            <h2 id="title-sponsor" className="wf-docs-section-title">Title Sponsor</h2>
            <span className="wf-sponsor-price"><strong>{titleSponsorPrice}</strong> / lifetime</span>
          </div>
          <p className="wf-docs-lead">
            One brand gets the logo spot at the top left of Winkfold’s navbar, beside the Winkfold icon.
            The logo links to your product from every page.
          </p>
          {titleSponsor ? (
            <p className="wf-docs-lead">Currently sponsored by {titleSponsor.name}.</p>
          ) : (
            <a
              href={sponsorInquiry("the lifetime Title Sponsor spot in the navbar", titleSponsorPrice)}
              className="wf-sponsor-slot"
            >
              <span>Become the Title Sponsor{"\u00a0"}<span aria-hidden="true">↗</span></span>
            </a>
          )}
        </section>

        <section className="wf-docs-section" aria-labelledby="sponsor-packs">
          <div className="wf-sponsor-heading">
            <h2 id="sponsor-packs" className="wf-docs-section-title">Pick a pack</h2>
            <span className="wf-sponsor-price"><strong>{packPrice}</strong> / month</span>
          </div>
          <p className="wf-docs-lead">
            Your logo and product link appear above your chosen pack in the{" "}
            <Link href="/library" className="wf-docs-link">avatar library</Link>.
          </p>
          <ul className="wf-sponsor-slots">
            {PACKS.map((pack) => {
              const sample = catalog.find((item) => item.id === pack.sampleId);
              if (!sample) throw new Error(`Missing sponsor pack illustration: ${pack.sampleId}`);

              return (
                <li key={pack.id}>
                  <a
                    className="wf-sponsor-slot"
                    href={sponsorInquiry(`the ${pack.label} pack in the Library`, `${packPrice} per month`)}
                    aria-label={`Sponsor ${pack.label} for ${packPrice} per month by email`}
                  >
                    <span className="wf-sponsor-pack" aria-hidden="true">
                      <Image src={sample.still} alt="" width={24} height={24} />
                      {pack.label}
                    </span>
                    <span className="wf-sponsor-slot-placeholder" aria-hidden="true">
                      + Your logo here
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="wf-docs-lead">
            Each pack has one sponsor. I’ll confirm availability by email before sending a payment link.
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
