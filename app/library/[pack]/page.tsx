import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Avatar from "@winkfold/avatars/server";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import catalog from "@winkfold/avatars/catalog";
import CodeBlock from "@/components/code-block";
import GardenIllustration from "@/components/garden-illustration";
import { DownloadIcon } from "@/components/icons";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import LinkArrow from "@/components/link-arrow";
import PackSponsorCard from "@/components/pack-sponsor-card";
import { SponsorSlot } from "@/components/sponsor-pill";
import { buildAvatarHref, buildZipHref } from "@/lib/avatar-api";
import { packageName, packageVersion } from "@/lib/avatar-package";
import { PACKS, avatarAnchorId, findAvatarPack } from "@/lib/avatar-packs";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_URL, GITHUB_URL, NPM_URL, SITE_URL } from "@/lib/site";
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

export default async function PackLibraryPage({
  params,
}: {
  params: Promise<{ pack: string }>;
}) {
  const { pack: packParam } = await params;
  const pack = findAvatarPack(packParam);
  if (!pack) notFound();

  const items = catalog.filter((item) => item.pack === pack.id);
  const { packSponsors } = await getLiveSponsors();
  const sponsor = packSponsors[pack.id];
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  const otherPacks = PACKS.filter((candidate) => candidate.id !== pack.id);

  const packCounts = catalog.reduce<Record<string, number>>((acc, item) => {
    acc[item.pack] = (acc[item.pack] ?? 0) + 1;
    return acc;
  }, {});

  const subpathSnippet = `import { ${pack.component} } from "${packageName}/${pack.id}";

export function UserAvatar({ name }: { name: string }) {
  return <${pack.component} name={name} size={48} shape="circle" interactive />;
}`;

  const rscSnippet = `import "${packageName}/styles/${pack.id}.css";
import { ${pack.component} } from "${packageName}/server";

export function ServerAvatar({ name }: { name: string }) {
  return <${pack.component} name={name} size={48} shape="circle" embedStyles={false} />;
}`;

  const apiUrl = `${SITE_URL}/api/avatar?name=Maria+Mitchell&variant=${pack.id}&shape=circle&size=96`;
  const zipHref = buildZipHref(pack.id, "auto", "default");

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
        downloadUrl: NPM_URL,
        license: "https://opensource.org/licenses/MIT",
        programmingLanguage: ["TypeScript", "React", "SVG"],
        author: { "@type": "Person", name: "Aditya", url: AUTHOR_URL },
      },
    ],
  };

  return (
    <main className="wf-docs wf-lib-page">
      <JsonLd data={jsonLd} />

      <IntentLink href="/library" className="wf-docs-breadcrumb">
        <LinkArrow direction="left" /> All {catalog.length} avatars
      </IntentLink>

      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">{pack.label} SVG Avatars</h1>
          <div className="wf-docs-subtitle-row">
            <code>{packageName}/{pack.id}</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{items.length} {pack.unit}</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{pack.bundleSize}</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>MIT license</span>
          </div>
        </div>
        <p className="wf-docs-summary">{pack.description}</p>
        <div className="wf-lib-pack-head">
          <SponsorSlot
            sponsor={sponsor}
            href={`/sponsor/checkout/${pack.id}`}
            label={activeSponsor ? "Sponsored by" : ""}
            placeholder="Your brand"
            hint={`Sponsor ${pack.label} · $9 / month`}
            variant="bare"
          />
          <a
            href={zipHref}
            download
            className="wf-lib-zip-btn"
            title={`Download all ${items.length} ${pack.label} SVGs as ZIP`}
          >
            <DownloadIcon />
            <span>Download {pack.label} ZIP</span>
          </a>
        </div>
      </header>

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="pack-overview">
          <h2 id="pack-overview" className="wf-docs-section-title">Pack highlights</h2>
          <dl className="wf-docs-meta-list">
            <div className="wf-docs-meta-item">
              <dt>Characters</dt>
              <dd>{items.length} animated &amp; still SVGs</dd>
            </div>
            <div className="wf-docs-meta-item">
              <dt>Interaction</dt>
              <dd>{pack.interaction}</dd>
            </div>
            <div className="wf-docs-meta-item">
              <dt>Best for</dt>
              <dd>{pack.bestFor}</dd>
            </div>
          </dl>
        </section>

        <section className="wf-docs-section" aria-labelledby="pack-characters">
          <div className="wf-lib-pack-head">
            <h2 id="pack-characters" className="wf-docs-section-title">
              All {items.length} {pack.label} characters
            </h2>
            <IntentLink href={`/library#${pack.id}`} className="wf-docs-link">
              Customize in playground
            </IntentLink>
          </div>
          <InteractiveAvatarZone>
          <ul className="wf-lib-grid" aria-label={`${pack.label} avatars`}>
            {activeSponsor && (
              <PackSponsorCard pack={pack.id} packLabel={pack.label} sponsor={activeSponsor} />
            )}
            {items.map((item) => {
              const svgHref = buildAvatarHref({
                avatar: item.id,
                shape: "auto",
                palette: "default",
                download: true,
                name: item.name,
              });
              return (
                <li key={item.id} className="wf-lib-card">
                  <div className="wf-lib-card-stage">
                    <Avatar
                      name={item.name}
                      avatar={item.id}
                      embedStyles={false}
                      size={56}
                      motion="hover"
                      data-wf-interactive="true"
                      role="button"
                      tabIndex={0}
                      aria-label={item.name}
                      title={item.name}
                    />
                  </div>
                  <span className="wf-docs-caption wf-lib-card-name">{item.name}</span>
                  <div className="wf-lib-card-actions">
                    <a
                      href={svgHref}
                      download
                      className="wf-lib-mini-link"
                      aria-label={`Download ${item.name} SVG`}
                    >
                      svg
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
          </InteractiveAvatarZone>
        </section>

        <section className="wf-docs-section" aria-labelledby="pack-react">
          <div className="wf-docs-section-header">
            <h2 id="pack-react" className="wf-docs-section-title">Use {pack.label} in React</h2>
            <p className="wf-docs-lead">
              Import directly from <code>{packageName}/{pack.id}</code> to bundle only the {pack.label} pack ({pack.bundleSize}), or pass <code>variant=&quot;{pack.id}&quot;</code> on the default <code>&lt;Avatar /&gt;</code>.
            </p>
          </div>
          <CodeBlock language="tsx" code={subpathSnippet} />
        </section>

        <section className="wf-docs-section" aria-labelledby="pack-rsc">
          <div className="wf-docs-section-header">
            <h2 id="pack-rsc" className="wf-docs-section-title">Next.js Server Components &amp; strict CSP</h2>
            <p className="wf-docs-lead">
              Render {pack.label} avatars with 0 KB of client JavaScript and zero inline <code>&lt;style&gt;</code> tags using the server subpath and static CSS.
            </p>
          </div>
          <CodeBlock language="tsx" code={rscSnippet} />
        </section>

        <section className="wf-docs-section" aria-labelledby="pack-api">
          <div className="wf-docs-section-header">
            <h2 id="pack-api" className="wf-docs-section-title">Free hosted SVG &amp; PNG URL API</h2>
            <p className="wf-docs-lead">
              Embed deterministic {pack.label} avatars in emails, Markdown, Vue, Svelte, or Open Graph images with no install. Append <code>&amp;format=png</code> for raster PNG output.
            </p>
          </div>
          <CodeBlock language="html" code={`<img src="${apiUrl}" alt="Maria Mitchell avatar" width="48" height="48" />`} />
        </section>

        <section className="wf-docs-section" aria-labelledby="other-packs">
          <div className="wf-docs-section-header">
            <h2 id="other-packs" className="wf-docs-section-title">Explore other avatar packs</h2>
            <p className="wf-docs-lead">
              Compare all {catalog.length} avatars in the <IntentLink href="/library" className="wf-docs-link">interactive library</IntentLink>, read the <IntentLink href="/docs" className="wf-docs-link">full docs</IntentLink>, or see the <IntentLink href="/docs/boring-avatars-alternative" className="wf-docs-link">boring-avatars migration guide</IntentLink>.
            </p>
          </div>
          <ul className="wf-docs-pack-chips">
            {otherPacks.map((other) => (
              <li key={other.id}>
                <IntentLink href={`/library/${other.id}`} className="wf-docs-pack-chip">
                  <Avatar avatar={other.sampleId} size={24} motion="hover" embedStyles={false} />
                  <span>{other.label}</span>
                  <span className="wf-docs-pack-chip-count">{packCounts[other.id] ?? 0}</span>
                </IntentLink>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <GardenIllustration source="/library-kitchen-garden.svg" viewBox="0 0 600 154" plants={CROPS} foreground="runners-and-snail" />
    </main>
  );
}
