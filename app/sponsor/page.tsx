import type { Metadata } from "next";
import Image from "next/image";
import type { CSSProperties } from "react";
import IntentLink from "@/components/intent-link";
import catalog from "@winkfold/avatars/catalog";
import AskChatGPT from "@/components/ask-chatgpt";
import DocsFaq from "@/components/docs-faq";
import JsonLd from "@/components/json-ld";
import LinkArrow from "@/components/link-arrow";
import SponsorPill from "@/components/sponsor-pill";
import SponsorThanks from "@/components/sponsor-thanks";
import WallOfFame from "@/components/wall-of-fame";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getSponsorAudience } from "@/lib/sponsor-audience";
import { findSponsorPlacement, packPlacements, packPrice, titlePlacement, type SponsorPlacement, type SponsorPlacementId } from "@/lib/sponsor-placements";
import { getSponsorAvailability } from "@/lib/sponsor-store";
import { isSponsorActive } from "@/lib/title-sponsor";
import { audiencePages } from "@/lib/audience-pages";
import "../docs/docs.css";
import "./sponsor.css";

const actionArrow = <LinkArrow />;
const contactEmail = "adityakodez@gmail.com";
const supportHref = "https://buymeacoffee.com/adikodez";
const SPONSOR_DESCRIPTION = `Become Winkfold’s Title Sponsor for ${titlePlacement.price} for 3 months (one-time), sponsor an avatar pack for ${packPrice} per month, or offer Aditya access to your product.`;

const SPONSOR_TITLE = "Sponsor — Reach React & Next.js Builders";

const projects = [
  { name: "Kun", logo: "kun.webp", href: "https://www.kun-agent.com" },
  { name: "MarkLayer", logo: "marklayer.svg", href: "https://marklayer.app" },
  { name: "AI Dosa", logo: "ai-dosa.webp", href: "https://ai.dosa.dev" },
  { name: "uilab", logo: "uilab.webp", href: "https://uilab.tmih06.com" },
  { name: "Openinary", logo: "openinary.svg", href: "https://openinary.dev/?utm_source=winkfold&utm_medium=sponsor" },
];

export const metadata: Metadata = buildPageMetadata({
  title: SPONSOR_TITLE,
  description: SPONSOR_DESCRIPTION,
  path: "/sponsor",
});

const SPONSOR_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Sponsor", path: "/sponsor" },
    ]),
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/sponsor#webpage`,
      url: `${SITE_URL}/sponsor`,
      name: `${SPONSOR_TITLE} · Winkfold`,
      description: SPONSOR_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
  ],
};

const ALL_IDS: readonly SponsorPlacementId[] = [titlePlacement.id, ...packPlacements.map((p) => p.id)];
function sponsorStill(id: string) {
  const sample = catalog.find((item) => item.id === id);
  if (!sample) throw new Error(`Missing sponsor illustration: ${id}`);
  return sample.still + process.env.WINKFOLD_ART_QUERY;
}

const PACK_SAMPLES = packPlacements.map((pack) => ({ ...pack, still: sponsorStill(pack.sampleId) }));

const audienceDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

async function SponsorAudience() {
  const audience = await getSponsorAudience();
  const maxVisitors = Math.max(...Object.values(audience.pages));
  // Keep the longest row within 18 faces, increasing the shared scale in steps of 500.
  const visitorsPerFace = Math.max(1_000, Math.ceil(maxVisitors / 18 / 500) * 500);
  const columns = Math.max(1, Math.round(maxVisitors / visitorsPerFace));
  return (
    <section className="wf-docs-section wf-sponsor-audience" aria-labelledby="sponsor-audience">
      <div className="wf-sponsor-heading">
        <h2 id="sponsor-audience" className="wf-docs-section-title">Winkfold since launch</h2>
        <span className="wf-sponsor-price">{audienceDate.formatRange(new Date("2026-12-08"), new Date(audience.through))}</span>
      </div>
      <dl className="wf-sponsor-totals">
        <div><dt>Est. visitors</dt><dd>{audience.visitors.toLocaleString("en-US")}</dd></div>
        <div><dt>Page views</dt><dd>{audience.pageViews.toLocaleString("en-US")}</dd></div>
        <div><dt>Countries &amp; regions</dt><dd>{audience.countries.length}+</dd></div>
      </dl>
      <figure className="wf-sponsor-traffic" style={{ "--face-columns": columns } as CSSProperties}>
        <figcaption>
          <span>Estimated visitors by page</span>
          <span>≈ {visitorsPerFace.toLocaleString("en-US")} per face</span>
        </figcaption>
        {audiencePages.map(({ label, href, pack, faces }) => {
          const visitors = audience.pages[href];
          const faceCount = Math.round(visitors / visitorsPerFace);
          return (
            <IntentLink key={href} href={href} className="wf-sponsor-traffic-row">
              <span>{label}</span>
              <span className="wf-sponsor-faces" data-pack={pack} aria-hidden="true">
                {Array.from({ length: faceCount }, (_, index) => (
                  <Image
                    key={index}
                    src={`/art/audience.svg${process.env.WINKFOLD_ART_QUERY}#${pack}-${faces[index % faces.length]}`}
                    width={28} height={28} unoptimized alt=""
                    style={{ "--i": index } as CSSProperties}
                  />
                ))}
              </span>
              <strong>{visitors.toLocaleString("en-US")}</strong>
            </IntentLink>
          );
        })}
      </figure>
      <DocsFaq items={[{
        q: "How are these numbers counted?",
        a: [
          "We used Vercel Analytics for Dec 8–14, 2026 and Tracwell from Dec 15 onward. We update the totals daily through the last complete day in UTC. The country count combines locations recorded by Talvess and Tracwell, counting each country or region once.",
          "Returning visitors may count again on another day. People who visit multiple pages appear in each row. Page views include repeat loads and a spike on the docs page. How often sponsors appear depends on placement and how far visitors scroll.",
        ],
      }]} />
    </section>
  );
}

const productAccessHref = `mailto:${contactEmail}?subject=${encodeURIComponent("Product access for Aditya")}&body=${encodeURIComponent(
  "Hi Aditya, I'd like to give you access to my product.\r\n\r\nProduct name: \r\nWebsite: \r\nAccess I can offer: \r\nHow to get started: "
)}`;

const firstParam = (v: string | string[] | undefined) => (typeof v === "string" ? v : Array.isArray(v) ? v[0] ?? "" : "");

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
  const [params, availability] = await Promise.all([searchParams, getSponsorAvailability(ALL_IDS)]);
  const { states, liveSponsors } = availability;
  const activeTitle = isSponsorActive(liveSponsors.titleSponsor) ? liveSponsors.titleSponsor : null;
  const { packSponsors } = liveSponsors;
  const hasOpenPack = packPlacements.some(({ id }) => states[id].status === "open" && !isSponsorActive(packSponsors[id]));

  const returnedPlacement = findSponsorPlacement(firstParam(params.placement));
  const confirmed = Boolean(
    returnedPlacement && (
      states[returnedPlacement.id]?.status === "booked" ||
      (returnedPlacement.id === "title" ? Boolean(activeTitle) : isSponsorActive(packSponsors[returnedPlacement.id]))
    )
  );
  const checkoutNotice = buildCheckoutNotice(firstParam(params.checkout).toLowerCase(), firstParam(params.status).toLowerCase(), returnedPlacement, confirmed);
  const titleState = states[titlePlacement.id];

  return (
    <main className="wf-docs wf-sponsor">
      <JsonLd data={SPONSOR_JSON_LD} />
      <header className="wf-docs-intro">
        <h1 className="wf-docs-section-title">Hey, I’m Aditya <span aria-hidden="true">👋</span></h1>
        <p className="wf-docs-summary">I’m a student and I built Winkfold in my spare&nbsp;time&nbsp;:)</p>
        <p className="wf-docs-summary">
          I cover the hosting and deployment costs myself. If you’ve used Winkfold in a project,
          your support helps me pay those bills and keep Winkfold free for everyone.
        </p>
        <div className="wf-sponsor-intro-links">
          <a href={supportHref} className="wf-docs-link wf-sponsor-action-label">
            Support me personally <span aria-hidden="true">♡</span>
          </a>
          <a href="#sponsor-packs" className="wf-docs-link wf-sponsor-action-label">
            Sponsor a pack {actionArrow}
          </a>
        </div>
      </header>

      {checkoutNotice && (
        <div className="wf-sponsor-notice" role="status">
          <p>{checkoutNotice.message}</p>
          {checkoutNotice.actionHref && checkoutNotice.actionLabel && (
            <IntentLink href={checkoutNotice.actionHref} className="wf-docs-link wf-sponsor-action-label">{checkoutNotice.actionLabel} <LinkArrow direction="right" /></IntentLink>
          )}
        </div>
      )}

      {!availability.ok && (
        <div className="wf-sponsor-notice" role="status">
          <p>Spot availability couldn’t be verified right now. Please refresh in a moment to check open placements.</p>
        </div>
      )}

      <div className="wf-docs-sections">
        <SponsorAudience />

        <section className="wf-docs-section" aria-labelledby="title-sponsor">
          <div className="wf-sponsor-heading">
            <h2 id="title-sponsor" className="wf-docs-section-title">Title Sponsor</h2>
            <span className="wf-sponsor-price"><strong>{titlePlacement.price}</strong> / 3 months</span>
          </div>
          <p className="wf-docs-lead">
            One-time payment for 3 calendar months, no auto-renew. Your mark and brand name are featured as Winkfold’s primary supporter across the site, with your one-line tagline shown in full on /docs, /library, and /sponsor:
          </p>
          <ul className="wf-sponsor-perks">
            <li>Home hero, directly above the headline (mark &amp; brand name)</li>
            <li>Top of the <IntentLink href="/docs" className="wf-docs-link">docs</IntentLink> and <IntentLink href="/library" className="wf-docs-link">library</IntentLink> pages (mark, brand name, and visible tagline)</li>
            <li>Featured as the active Title Sponsor on <IntentLink href="/sponsor" className="wf-docs-link">/sponsor</IntentLink></li>
          </ul>
          {activeTitle ? (
            <div className="wf-sponsor-active-title"><SponsorPill sponsor={activeTitle} label="Currently sponsored by" variant="banner" /></div>
          ) : titleState.status === "booked" ? (
            <p className="wf-docs-lead">The Title Sponsor spot is currently booked.</p>
          ) : titleState.status === "unknown" ? (
            <p className="wf-docs-lead">Title Sponsor availability couldn’t be verified right now. Refresh in a moment to check.</p>
          ) : (
            <IntentLink className="wf-sponsor-slot" href="/sponsor/checkout/title"><span className="wf-sponsor-action-label">Become the Title Sponsor {actionArrow}</span></IntentLink>
          )}
        </section>

        <section className="wf-docs-section" aria-labelledby="sponsor-packs">
          <div className="wf-sponsor-heading">
            <h2 id="sponsor-packs" className="wf-docs-section-title">Pick a pack</h2>
            <span className="wf-sponsor-price"><strong>{packPrice}</strong> / month</span>
          </div>
          <p className="wf-docs-lead">
            Your pack sponsorship includes the following placements.
          </p>
          <ul className="wf-sponsor-perks">
            <li>Your mark and name in the rotating sponsor slot beside &ldquo;Try a name&rdquo; in <IntentLink href="/docs" className="wf-docs-link">Docs</IntentLink> and in the bottom bar of the <IntentLink href="/library" className="wf-docs-link">Library</IntentLink></li>
            <li>Featured sponsor card with your mark, brand name, and visible tagline inside your pack’s grid on <IntentLink href="/library" className="wf-docs-link">/library</IntentLink>, plus beside its heading and ZIP download</li>
            <li>Next to your pack in the <IntentLink href="/docs#subpaths" className="wf-docs-link">/docs</IntentLink> subpaths list (mark &amp; brand name)</li>
          </ul>
          {hasOpenPack && (
            <AskChatGPT
              question="Which pack should I sponsor?"
              prompt={`Ask about my product, audience and goals first. After I reply, check ${SITE_URL}/sponsor#sponsor-packs and explain which pack fits, if any. Only recommend a pack you can verify is available.`}
            />
          )}
          <ul className="wf-sponsor-slots">
            {PACK_SAMPLES.map((pack) => {
              const active = isSponsorActive(packSponsors[pack.id]) ? packSponsors[pack.id] : undefined;
              const state = states[pack.id];
              const illustration = <span className="wf-sponsor-pack"><Image src={pack.still} alt="" width={24} height={24} unoptimized />{pack.label}</span>;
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
                    <IntentLink className="wf-sponsor-slot" href={`/sponsor/checkout/${pack.id}`} aria-label={`Sponsor ${pack.label}`}>
                      {illustration}<span className="wf-sponsor-slot-placeholder" aria-hidden="true">+ Sponsor {pack.label}</span>
                    </IntentLink>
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

        <WallOfFame />

        <div className="wf-sponsor-projects">
          <p id="used-by">Used by</p>
          <ul aria-labelledby="used-by">
            {projects.map(({ name, logo, href }) => (
              <li key={name}>
                <a href={href} title={name} target="_blank" rel="noopener noreferrer">
                  <Image src={`/used-by/${logo}`} alt="" width={22} height={22} unoptimized />
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <section className="wf-docs-section" aria-labelledby="product-access">
          <div className="wf-sponsor-heading"><h2 id="product-access" className="wf-docs-section-title">Give me a product to try</h2><span className="wf-sponsor-price">Free</span></div>
          <p className="wf-docs-lead">If you’re building something I might use, send me a link and offer a trial, subscription, or license.</p>
          <ul className="wf-sponsor-slots">
            <li style={{ gridColumn: "1 / -1" }}><a href={productAccessHref} className="wf-sponsor-slot"><span className="wf-sponsor-action-label">Offer product access {actionArrow}</span></a></li>
            <li><a href="https://talvess.app" className="wf-sponsor-slot"><span><Image src="/talvess-logo.svg" alt="" width={25} height={20} />Talvess</span></a></li>
            <li><a href="https://tracwell.app" className="wf-sponsor-slot"><span><Image src="/tracwell-logo.svg" alt="" width={22} height={22} />Tracwell</span></a></li>
          </ul>
        </section>

        <section className="wf-docs-section" aria-labelledby="buy-me-a-coffee">
          <h2 id="buy-me-a-coffee" className="wf-docs-section-title">
            Buy me a coffee{" "}
            <svg aria-hidden="true" viewBox="0 0 26 24" width="1.3em" height="1.2em" fill="none" strokeLinecap="round" style={{ verticalAlign: "-0.22em" }}>
              <path d="M8 5C6 3 9 3 8 1M13 5c-2-2 1-2 0-4" stroke="currentColor" strokeWidth="1.6" opacity=".6" />
              <path d="M18 10c8-2 7 7-1 7" stroke="#efa31d" strokeWidth="3" />
              <path d="M2 9c0-3.5 17-3.5 17 0l-1 8c-.9 7-14.1 7-15 0Z" fill="#ffca35" />
              <ellipse cx="10.5" cy="9" rx="7" ry="1.5" fill="#633719" />
              <path d="M7 14v1m5.5-.5 1.5-.8M9 17q1.5 1.7 3 0" stroke="#33251a" strokeWidth="1.65" />
            </svg>
          </h2>
          <p className="wf-docs-lead">If you’ve used Winkfold in a project, feel free to leave a link in your note. I’d love to see what you made.</p>
          <div className="wf-sponsor-intro-links">
            <a href={supportHref} className="wf-docs-link wf-sponsor-action-label">Leave a tip {actionArrow}</a>
            <a href={`${supportHref}/membership`} className="wf-docs-link wf-sponsor-action-label">Support me monthly {actionArrow}</a>
          </div>
        </section>
      </div>
      <SponsorThanks contactEmail={contactEmail} />
    </main>
  );
}
