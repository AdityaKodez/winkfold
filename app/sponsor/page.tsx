import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import catalog from "@winkfold/avatars/catalog";
import type { AvatarPack } from "@winkfold/avatars/core";
import JsonLd from "@/components/json-ld";
import LinkArrow from "@/components/link-arrow";
import PackSponsorCard from "@/components/pack-sponsor-card";
import SponsorGardenFooter from "@/components/sponsor-garden-footer";
import SponsorPill from "@/components/sponsor-pill";
import WallOfFame from "@/components/wall-of-fame";
import { getGitHubStars } from "@/lib/github";
import { getNpmWeeklyDownloads } from "@/lib/npm-stats";
import { findSponsorPlacement, packPlacements, packPrice, titlePlacement, type SponsorPlacement, type SponsorPlacementId } from "@/lib/sponsor-placements";
import { getSponsorAvailability } from "@/lib/sponsor-store";
import { isSponsorActive, type Sponsor } from "@/lib/title-sponsor";
import "../docs/docs.css";
import "./sponsor.css";

const contactEmail = "adityakodez@gmail.com";
const SPONSOR_DESCRIPTION = `Become Winkfold’s Title Sponsor for ${titlePlacement.price} for 3 months (one-time), sponsor an avatar pack for ${packPrice} per month, or offer Aditya access to your product.`;

const SPONSOR_TITLE = "Sponsor Winkfold — Reach React & Next.js Builders";

export const metadata: Metadata = {
  title: SPONSOR_TITLE,
  description: SPONSOR_DESCRIPTION,
  alternates: { canonical: "/sponsor" },
  openGraph: {
    type: "website",
    siteName: "Winkfold",
    url: "/sponsor",
    title: `${SPONSOR_TITLE} · Winkfold`,
    description: SPONSOR_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SPONSOR_TITLE} · Winkfold`,
    description: SPONSOR_DESCRIPTION,
  },
};

const PACK_COUNTS = catalog.reduce<Record<AvatarPack, number>>(
  (acc, item) => {
    if (item.pack in acc) acc[item.pack as AvatarPack] += 1;
    return acc;
  },
  { doodles: 0, blocks: 0, profiles: 0, bloom: 0 }
);

const PACK_HOOKS: Record<AvatarPack, string> = {
  doodles: `${PACK_COUNTS.doodles} faces`,
  blocks: `${PACK_COUNTS.blocks} eye-tracking`,
  profiles: `${PACK_COUNTS.profiles} portraits`,
  bloom: `${PACK_COUNTS.bloom} gradients`,
};

const ALL_IDS: readonly SponsorPlacementId[] = [titlePlacement.id, ...packPlacements.map((p) => p.id)];
const PACK_SAMPLES = packPlacements.map((pack) => {
  const sample = catalog.find((i) => i.id === pack.sampleId);
  if (!sample) throw new Error(`Missing sponsor pack illustration: ${pack.sampleId}`);
  return { ...pack, still: sample.still, hook: PACK_HOOKS[pack.id] };
});

const SAMPLE_TITLE_SPONSOR: Sponsor = {
  name: "Your brand",
  href: "https://winkfold.akoder.xyz/sponsor/checkout/title",
  tagline: "One-line tagline shown across /docs, /library, and /sponsor.",
};

const SAMPLE_PACK_SPONSOR: Sponsor = {
  name: "Your brand",
  href: "https://winkfold.akoder.xyz/sponsor/checkout/blocks",
  tagline: "Featured inside your pack’s /library grid, /docs subpaths, and READMEs.",
};

const titleWaitlistHref = `mailto:${contactEmail}?subject=${encodeURIComponent("Winkfold Title Sponsor waitlist")}&body=${encodeURIComponent(
  "Hi Aditya, I'd like to reserve the next available Title Sponsor slot on Winkfold.\r\n\r\nCompany / product: \r\nWebsite: \r\nPreferred start window: "
)}`;

const productAccessHref = `mailto:${contactEmail}?subject=${encodeURIComponent("Product access for Aditya")}&body=${encodeURIComponent(
  "Hi Aditya, I'd like to give you access to my product.\r\n\r\nProduct name: \r\nWebsite: \r\nAccess I can offer: \r\nHow to get started: "
)}`;

const SPONSOR_FAQS = [
  {
    question: "How quickly does my sponsorship go live?",
    answer: "Automatically within seconds of Dodo Payments confirmation. Your brand name, tagline, link, and uploaded square logo publish across the site with no manual wait.",
  },
  {
    question: "Do I receive an invoice and tax receipt?",
    answer: "Yes. Dodo Payments automatically emails a receipt and tax invoice to the contact email you enter at checkout.",
  },
  {
    question: "Can I cancel a pack sponsorship anytime?",
    answer: `Yes. Pack sponsorships are ${packPrice}/month and can be cancelled in one click from your Dodo billing link or by emailing ${contactEmail}. Title Sponsor is a one-time 3-month pass with no auto-renew.`,
  },
  {
    question: "How are sponsor links and logos displayed?",
    answer: "All sponsor links use rel=\"sponsored noopener noreferrer\". Upload a square PNG, JPEG, or WebP mark (up to 512 KB) that stays crisp alongside your brand name in both light and dark mode.",
  },
] as const;

const SPONSOR_FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: SPONSOR_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

const PRESS_CHIPS = ["#6 HotRepo TypeScript", "GitGem", "UIInspoo"] as const;

const firstParam = (v: string | string[] | undefined) => (typeof v === "string" ? v : Array.isArray(v) ? v[0] ?? "" : "");

function formatEndDate(endsAt: string | undefined): string | null {
  if (!endsAt) return null;
  const parsed = Date.parse(`${endsAt}T00:00:00Z`);
  if (Number.isNaN(parsed)) return null;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(parsed);
}

function buildCheckoutNotice(checkout: string, status: string, placement: SponsorPlacement | undefined, confirmed: boolean) {
  const retry = (verb: string) =>
    placement && !confirmed ? { actionHref: `/sponsor/checkout/${placement.id}`, actionLabel: `${verb} ${placement.label} checkout` } : {};
  if (checkout === "cancelled" || (checkout === "returned" && status === "cancelled")) {
    return { message: "Checkout was cancelled before payment completed. You can return to the checkout form anytime while this spot is open.", ...retry("Return to") };
  }
  if (checkout !== "returned") return null;
  if (status === "failed") return { message: "Payment didn’t go through. Return to the checkout form to try again with a different payment method.", ...retry("Retry") };
  if (confirmed) return { message: "Thanks for sponsoring Winkfold! Your payment is confirmed and your placement is now live." };
  if (status === "succeeded" || status === "active") return { message: "Payment submitted. We’re waiting for final confirmation from Dodo — your placement will go live automatically once confirmed." };
  return { message: "Your payment is still pending confirmation. Your placement will go live automatically once Dodo confirms it — if another buyer completed checkout first, your payment will be refunded automatically." };
}

export default async function SponsorPage({ searchParams }: PageProps<"/sponsor">) {
  const [params, availability, githubStars, npmWeeklyDownloads] = await Promise.all([
    searchParams,
    getSponsorAvailability(ALL_IDS),
    getGitHubStars(),
    getNpmWeeklyDownloads(),
  ]);
  const { states, liveSponsors } = availability;
  const activeTitle = isSponsorActive(liveSponsors.titleSponsor) ? liveSponsors.titleSponsor : null;
  const { packSponsors } = liveSponsors;

  const returnedPlacement = findSponsorPlacement(firstParam(params.placement));
  const confirmed = Boolean(
    returnedPlacement && (
      states[returnedPlacement.id]?.status === "booked" ||
      (returnedPlacement.id === "title" ? Boolean(activeTitle) : isSponsorActive(packSponsors[returnedPlacement.id]))
    )
  );
  const checkoutNotice = buildCheckoutNotice(firstParam(params.checkout).toLowerCase(), firstParam(params.status).toLowerCase(), returnedPlacement, confirmed);
  const titleState = states[titlePlacement.id];
  const openPackCount = PACK_SAMPLES.filter((pack) => !isSponsorActive(packSponsors[pack.id]) && states[pack.id]?.status === "open").length;
  const titleBookedUntil = formatEndDate(activeTitle?.endsAt);
  const previewTitleSponsor = activeTitle ?? SAMPLE_TITLE_SPONSOR;
  const firstActivePack = PACK_SAMPLES.find((pack) => isSponsorActive(packSponsors[pack.id]));
  const previewPackId: AvatarPack = firstActivePack?.id ?? "blocks";
  const previewPackLabel = firstActivePack?.label ?? "Blocks";
  const previewPackSponsor: Sponsor = (firstActivePack ? packSponsors[firstActivePack.id] : undefined) ?? SAMPLE_PACK_SPONSOR;

  return (
    <main className="wf-docs wf-sponsor">
      <JsonLd data={SPONSOR_FAQ_JSON_LD} />

      <header className="wf-docs-intro">
        <h1 className="wf-docs-title">Sponsor Winkfold</h1>
        <p className="wf-docs-summary">Support Winkfold and get your product in front of React, Next.js, and design engineers browsing avatars, docs, GitHub, and npm.</p>
      </header>

      <section className="wf-sponsor-traction" aria-label="Winkfold reach and traction">
        <ul className="wf-sponsor-metrics">
          <li>
            <strong>{githubStars !== null ? githubStars.toLocaleString("en-US") : "115+"}</strong>
            <span>GitHub stars</span>
          </li>
          <li>
            <strong>{npmWeeklyDownloads !== null ? `${npmWeeklyDownloads.toLocaleString("en-US")}/wk` : "400+/wk"}</strong>
            <span>npm downloads</span>
          </li>
          <li>
            <strong>{catalog.length}</strong>
            <span>handcrafted SVGs · 4 packs</span>
          </li>
        </ul>
        <div className="wf-sponsor-press">
          <span className="wf-sponsor-press-label">Featured on</span>
          {PRESS_CHIPS.map((chip) => (
            <span key={chip} className="wf-sponsor-chip">{chip}</span>
          ))}
        </div>
      </section>

      {checkoutNotice && (
        <div className="wf-sponsor-notice" role="status">
          <p>{checkoutNotice.message}</p>
          {checkoutNotice.actionHref && checkoutNotice.actionLabel && (
            <Link href={checkoutNotice.actionHref} className="wf-docs-link wf-sponsor-action-label">{checkoutNotice.actionLabel} <LinkArrow direction="right" /></Link>
          )}
        </div>
      )}

      {!availability.ok && (
        <div className="wf-sponsor-notice" role="status">
          <p>Spot availability couldn’t be verified right now. Please refresh in a moment to check open placements.</p>
        </div>
      )}

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="title-sponsor">
          <div className="wf-sponsor-heading">
            <h2 id="title-sponsor" className="wf-docs-section-title">Title Sponsor</h2>
            <span className="wf-sponsor-price"><strong>{titlePlacement.price}</strong> / 3 months</span>
            {activeTitle && (
              <span className="wf-sponsor-status-pill">
                {titleBookedUntil ? `Booked through ${titleBookedUntil}` : "Currently booked"}
              </span>
            )}
          </div>
          <p className="wf-docs-lead">
            One-time payment for 3 calendar months, no auto-renew. Your mark and brand name are featured as Winkfold’s primary supporter across the site, GitHub, and npm, with your one-line tagline shown in full on /docs, /library, and /sponsor:
          </p>
          <ul className="wf-sponsor-perks">
            <li>Home hero, directly above the headline (mark &amp; brand name)</li>
            <li>Top of the <Link href="/docs" className="wf-docs-link">docs</Link> and <Link href="/library" className="wf-docs-link">library</Link> pages (mark, brand name, and visible tagline)</li>
            <li>Featured as the active Title Sponsor on <Link href="/sponsor" className="wf-docs-link">/sponsor</Link>, plus GitHub &amp; npm READMEs</li>
          </ul>
          <div className="wf-sponsor-preview-frame">
            <span className="wf-sponsor-preview-label">
              {activeTitle ? "Active Title Sponsor placement" : "Where Title Sponsor appears"}
            </span>
            <div className="wf-sponsor-preview-items">
              <div className="wf-sponsor-preview-item">
                <span className="wf-sponsor-preview-kicker">Home hero</span>
                <SponsorPill sponsor={previewTitleSponsor} label="Supported by" variant="hero" />
              </div>
              <div className="wf-sponsor-preview-item">
                <span className="wf-sponsor-preview-kicker">/docs &amp; /library banner</span>
                <SponsorPill sponsor={previewTitleSponsor} label="Sponsor" variant="banner" />
              </div>
            </div>
          </div>
          {activeTitle ? (
            <div className="wf-sponsor-waitlist">
              <p className="wf-docs-lead">
                {activeTitle.name} holds the active Title Sponsor spot{titleBookedUntil ? ` through ${titleBookedUntil}` : ""}. Need visibility now?{" "}
                <a href="#sponsor-packs" className="wf-docs-link">Pick an open {packPrice}/mo pack below</a>.
              </p>
              <a href={titleWaitlistHref} className="wf-sponsor-slot">
                <span className="wf-sponsor-action-label">Reserve next Title slot (join waitlist) <LinkArrow /></span>
              </a>
            </div>
          ) : titleState.status === "booked" ? (
            <div className="wf-sponsor-waitlist">
              <p className="wf-docs-lead">
                The Title Sponsor spot is currently booked. Need visibility now?{" "}
                <a href="#sponsor-packs" className="wf-docs-link">Pick an open {packPrice}/mo pack below</a>.
              </p>
              <a href={titleWaitlistHref} className="wf-sponsor-slot">
                <span className="wf-sponsor-action-label">Reserve next Title slot (join waitlist) <LinkArrow /></span>
              </a>
            </div>
          ) : titleState.status === "unknown" ? (
            <p className="wf-docs-lead">Title Sponsor availability couldn’t be verified right now. Refresh in a moment to check.</p>
          ) : (
            <Link className="wf-sponsor-slot" href="/sponsor/checkout/title"><span className="wf-sponsor-action-label">Become the Title Sponsor <LinkArrow /></span></Link>
          )}
        </section>

        <section className="wf-docs-section" aria-labelledby="sponsor-packs">
          <div className="wf-sponsor-heading">
            <h2 id="sponsor-packs" className="wf-docs-section-title">Pick a pack</h2>
            <span className="wf-sponsor-price"><strong>{packPrice}</strong> / month</span>
            {availability.ok && (
              <span className="wf-sponsor-status-pill">
                {openPackCount > 0 ? `${openPackCount} of ${PACK_SAMPLES.length} open` : `All ${PACK_SAMPLES.length} booked`}
              </span>
            )}
          </div>
          <p className="wf-docs-lead">
            Adopt one of the four avatar packs. All four packs appear together near the top of <Link href="/library" className="wf-docs-link">/library</Link>, plus inside their own pack section, in <Link href="/docs#subpaths" className="wf-docs-link">/docs</Link>, and in GitHub &amp; npm READMEs:
          </p>
          <ul className="wf-sponsor-perks">
            <li>In the 4-pack preview grid at the top of <Link href="/library" className="wf-docs-link">/library</Link> (mark &amp; brand name — 4 across on desktop, 2×2 on mobile)</li>
            <li>Featured sponsor card with your mark, brand name, and visible tagline inside your pack’s grid on <Link href="/library" className="wf-docs-link">/library</Link>, plus beside its heading and ZIP download</li>
            <li>Next to your pack in the <Link href="/docs#subpaths" className="wf-docs-link">/docs</Link> subpaths list, plus GitHub &amp; npm READMEs</li>
          </ul>
          <div className="wf-sponsor-preview-frame">
            <span className="wf-sponsor-preview-label">
              {firstActivePack ? `Active ${previewPackLabel} pack card on /library` : "Example pack card inside /library"}
            </span>
            <ul className="wf-sponsor-preview-card-list">
              <PackSponsorCard pack={previewPackId} packLabel={previewPackLabel} sponsor={previewPackSponsor} />
            </ul>
          </div>
          <ul className="wf-sponsor-slots">
            {PACK_SAMPLES.map((pack) => {
              const active = isSponsorActive(packSponsors[pack.id]) ? packSponsors[pack.id] : undefined;
              const state = states[pack.id];
              const illustration = (
                <span className="wf-sponsor-pack">
                  <Image src={pack.still} alt="" width={24} height={24} />
                  <span className="wf-sponsor-pack-meta">
                    <span>{pack.label}</span>
                    <small>{pack.hook}</small>
                  </span>
                </span>
              );
              return (
                <li key={pack.id}>
                  {active ? (
                    <a
                      href={active.href}
                      target="_blank"
                      rel="sponsored noopener noreferrer"
                      className="wf-sponsor-slot wf-sponsor-slot-active"
                      title={active.tagline ? `${pack.label} · ${active.name} — ${active.tagline}` : `${pack.label} · Sponsored by ${active.name}`}
                      aria-label={`${pack.label} pack, sponsored by ${active.name}`}
                    >
                      <span className="wf-sponsor-slot-brand">
                        {active.logo && <Image src={active.logo} alt="" width={22} height={22} unoptimized={active.logo.startsWith("/api/")} className="wf-sponsor-slot-brand-mark" />}
                        <span>{active.name}</span>
                        <LinkArrow className="wf-sponsor-slot-arrow" />
                      </span>
                    </a>
                  ) : state.status === "booked" || state.status === "unknown" ? (
                    <span className="wf-sponsor-slot wf-sponsor-slot-booked">{illustration}<small>{state.status === "booked" ? "Booked" : "Availability unavailable"}</small></span>
                  ) : (
                    <Link className="wf-sponsor-slot" href={`/sponsor/checkout/${pack.id}`} aria-label={`Sponsor ${pack.label} (${pack.hook})`}>
                      {illustration}<span className="wf-sponsor-slot-placeholder" aria-hidden="true">+ Sponsor {pack.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="wf-docs-lead">
            One sponsor per pack, cancel anytime from your Dodo billing link or email <a href={`mailto:${contactEmail}`} className="wf-docs-link">{contactEmail}</a>.
            For sponsorship questions, you can also reach me on X at <a href="https://x.com/AdiKodez" className="wf-docs-link">@AdiKodez</a>.
            We display your square mark alongside your brand name so it stays crisp in both light and dark mode.
          </p>
        </section>

        <section className="wf-docs-section" aria-labelledby="sponsor-faq">
          <h2 id="sponsor-faq" className="wf-docs-section-title">Sponsorship FAQ</h2>
          <dl className="wf-sponsor-faq">
            {SPONSOR_FAQS.map((item) => (
              <div key={item.question} className="wf-sponsor-faq-item">
                <dt>{item.question}</dt>
                <dd>{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <WallOfFame />

        <section className="wf-docs-section" aria-labelledby="product-access">
          <div className="wf-sponsor-heading"><h2 id="product-access" className="wf-docs-section-title">Give me a product to try</h2><span className="wf-sponsor-price">Free</span></div>
          <p className="wf-docs-lead">If you’re building something I might use, send me a link and offer a trial, subscription, or license.</p>
          <ul className="wf-sponsor-slots">
            <li><a href={productAccessHref} className="wf-sponsor-slot"><span className="wf-sponsor-action-label">Offer product access <LinkArrow /></span></a></li>
            <li><a href="https://talvess.app" className="wf-sponsor-slot"><span><Image src="/talvess-logo.svg" alt="" width={25} height={20} />Talvess</span></a></li>
          </ul>
        </section>

        <section className="wf-docs-section" aria-labelledby="buy-me-a-coffee">
          <h2 id="buy-me-a-coffee" className="wf-docs-section-title">Buy me a coffee</h2>
          <p className="wf-docs-lead">If you enjoy using Winkfold, a tip helps me keep making avatars.</p>
          <a href="https://buymeacoffee.com/adikodez" className="wf-sponsor-slot"><span className="wf-sponsor-action-label">Leave a tip <LinkArrow /></span></a>
        </section>
      </div>
      <SponsorGardenFooter />
    </main>
  );
}
