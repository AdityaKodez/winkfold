import type { Metadata } from "next";
import { notFound } from "next/navigation";
import catalog from "@winkfold/avatars/catalog";
import ServerCodeBlock from "@/components/server-code-block";
import GardenIllustration from "@/components/garden-illustration";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import { SponsorSlot } from "@/components/sponsor-pill";
import LibrarySessionPage from "@/components/library-session-page";
import LibraryShapeDock from "@/components/library-shape-dock";
import { PackCharacterGrid, PackZipButton } from "@/components/pack-library-view";
import { packageName, packageVersion } from "@/lib/avatar-package";
import { LIBRARY_PACKS, PACKS, avatarAnchorId, findAvatarPack } from "@/lib/avatar-packs";
import { packGridSsrKey } from "@/lib/pack-grid-client";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_URL, GITHUB_URL, SITE_URL } from "@/lib/site";
import { hasSponsorProduct } from "@/lib/sponsor-placements";
import { getInitialLibrarySession } from "@/lib/library-session-server";
import { getLiveSponsors } from "@/lib/sponsor-store";
import { isSponsorActive } from "@/lib/title-sponsor";
import "../library.css";

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return PACKS.map((pack) => ({ pack: pack.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pack: string }>;
}): Promise<Metadata> {
  const { pack: packParam } = await params;
  const pack = findAvatarPack(packParam);
  if (!pack) return {};

  const items = catalog.filter((item) => item.pack === pack.id);
  return buildPageMetadata({
    title: pack.seoTitle,
    description: `Browse all ${items.length} free animated ${pack.label} SVG avatars (${pack.bundleSize}). ${pack.shortSummary} MIT licensed for React, Next.js RSC, Web Components, and the free URL API.`,
    path: `/library/${pack.id}`,
    keywords: pack.seoKeywords,
  });
}

const CROPS = [
  { id: "climbing-peas", x: 61, y: 62, rootX: 61 }, { id: "pea-pods", x: 136, y: 91, rootX: 123 },
  { id: "alpine-strawberries", x: 232, y: 104, rootX: 220 }, { id: "strawberry-runner", x: 316, y: 115, rootX: 295 },
  { id: "young-carrot", x: 410, y: 119, rootX: 420 }, { id: "tall-carrot", x: 496, y: 81, rootX: 487 },
  { id: "little-carrot", x: 558, y: 122, rootX: 552 },
];

function PackArrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      className="wf-lib-pack-arrow"
      data-dir={direction}
      width="16"
      height="12"
      viewBox="0 0 18 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path className="wf-lib-pack-arrow-shaft" d="M2.5 7h11.5" />
      <path className="wf-lib-pack-arrow-head" d="M10 3.25 14 7l-4 3.75" />
    </svg>
  );
}

function PackShelf({ packId }: { packId: string }) {
  return (
    <nav className="wf-lib-pack-nav" aria-label="Avatar packs">
      <ul className="wf-lib-pack-shelf">
        {LIBRARY_PACKS.map((candidate) => {
          const active = candidate.id === packId;
          return (
            <li key={candidate.id} className="wf-lib-pack-shelf-item">
              <IntentLink
                href={`/library/${candidate.id}`}
                className="wf-lib-pack-shelf-link"
                aria-current={active ? "page" : undefined}
              >
                <span className="wf-lib-pack-shelf-label-wrap">
                  <span className="wf-lib-pack-shelf-label">{candidate.label}</span>
                  {active && (
                    <span className="wf-lib-pack-shelf-underline" aria-hidden="true">
                      <svg viewBox="0 0 48 7" preserveAspectRatio="none">
                        <path fill="currentColor" d="M1 1.5C14 4.3 32 3.8 46.4.6c1.4-.3 1.9 1.2.6 1.9C35 8 12 8.5.6 3.2c-1.1-.5-.8-2 .4-1.7Z" />
                      </svg>
                    </span>
                  )}
                </span>
              </IntentLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default async function PackLibraryPage({ params, searchParams }: PageProps<"/library/[pack]">) {
  const { pack: packParam } = await params;
  const pack = findAvatarPack(packParam);
  if (!pack) notFound();

  const items = catalog.filter((item) => item.pack === pack.id);
  const [{ packSponsors }, session] = await Promise.all([
    getLiveSponsors(), getInitialLibrarySession(searchParams),
  ]);
  const sponsor = packSponsors[pack.id];
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  // Name-based selection needs the whole pack, so render Fruits on the server.
  const isFruits = pack.id === "fruits";
  const subpath = isFruits ? "fruits/server" : pack.id;
  const subpathSnippet = `import { ${pack.component} } from "${packageName}/${subpath}";

export function UserAvatar({ name }: { name: string }) {
  return <${pack.component} name={name} size={48} shape="circle"${isFruits ? "" : " interactive"} />;
}`;

  const apiPath = `/api/avatar?name=Maria+Mitchell&variant=${pack.id}&shape=circle&size=96`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Library", path: "/library" },
        { name: pack.label, path: `/library/${pack.id}` },
      ]),
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/library/${pack.id}#webpage`,
        url: `${SITE_URL}/library/${pack.id}`,
        name: `${pack.seoTitle} · Winkfold`,
        description: pack.description,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          name: `Winkfold ${pack.label} SVG Avatars`,
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: `${SITE_URL}/library#${avatarAnchorId(item.id)}`,
          })),
        },
      },
      {
        "@type": "SoftwareSourceCode",
        name: `${packageName}/${pack.id}`,
        version: packageVersion,
        codeRepository: GITHUB_URL,
        license: "https://opensource.org/licenses/MIT",
        programmingLanguage: ["TypeScript", "React", "SVG"],
        author: { "@type": "Person", name: "Aditya", url: AUTHOR_URL },
      },
    ],
  };

  return (
    <LibrarySessionPage className="wf-docs wf-lib-pack-page" {...session}>
      <JsonLd data={jsonLd} />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/library/avatar-styles.css" />
      </noscript>

      <IntentLink href="/library" className="wf-lib-pack-back">
        <PackArrow direction="left" />
        <span>Library</span>
      </IntentLink>

      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">{pack.label}</h1>
          <div className="wf-docs-subtitle-row">
            <code>{packageName}/{pack.id}</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{items.length} {pack.unit}</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{pack.bundleSize}</span>
          </div>
        </div>
        <p className="wf-docs-summary">{pack.shortSummary}</p>
        <div className="wf-lib-pack-head">
          {!activeSponsor && hasSponsorProduct(pack.id) && (
            <SponsorSlot
              href={`/sponsor/checkout/${pack.id}`}
              label=""
              placeholder="Your brand"
              hint={`Sponsor ${pack.label} · $9 / month`}
              variant="bare"
            />
          )}
          <PackZipButton packId={pack.id} label={pack.label} count={items.length} />
        </div>
      </header>

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="pack-characters">
          <h2 id="pack-characters" className="wf-docs-section-title">Characters</h2>
          <PackCharacterGrid
            key={packGridSsrKey(pack.id, activeSponsor)}
            packId={pack.id}
            packLabel={pack.label}
            firstIndex={catalog.findIndex(item => item.pack === pack.id)}
            sponsor={activeSponsor}
          />
        </section>

        <section className="wf-docs-section" aria-labelledby="pack-react">
          <div className="wf-docs-section-header">
            <h2 id="pack-react" className="wf-docs-section-title">Use {pack.label}</h2>
            <p className="wf-docs-lead">
              {isFruits ? <>Render on the server from <code>{packageName}/{subpath}</code> with zero avatar JavaScript. For tilt and clicks, use <code>{packageName}/fruits/kiwi</code> for one fruit or <code>{packageName}/fruits</code> for all 20 ({pack.bundleSize}).</> : <>Import just this pack from <code>{packageName}/{pack.id}</code>.</>} See the <IntentLink href="/docs" className="wf-docs-link">docs</IntentLink> for Server Components and strict CSP, or use the <a href={apiPath} className="wf-docs-link">/api/avatar</a> endpoint.
            </p>
          </div>
          <ServerCodeBlock language="tsx" code={subpathSnippet} />
        </section>

        <PackShelf packId={pack.id} />
      </div>

      <div className="wf-lib-pack-garden">
        <GardenIllustration source="/library-kitchen-garden.svg" viewBox="0 0 600 154" plants={CROPS} foreground="runners-and-snail" />
      </div>
      <LibraryShapeDock activePackId={pack.id} packSponsors={packSponsors} />
    </LibrarySessionPage>
  );
}
