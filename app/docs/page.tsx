import type { Metadata } from "next";
import Avatar from "@winkfold/avatars/server";
import { BlocksAvatarGroup } from "@winkfold/avatars/blocks";
import type { AvatarPack } from "@winkfold/avatars/core";
import catalog from "@winkfold/avatars/catalog";
import "@winkfold/avatars/styles.css";
import CodeBlock from "@/components/code-block";
import { CopyImportRow, DocsToc, IdentityExample, MigrationExample, NamePlayground, SeasonExample, UrlApiLink, UrlApiExample, type DocsTocItem } from "@/components/docs-demos";
import DocsFaq, { buildFaqJsonLd } from "@/components/docs-faq";
import WateringGarden from "@/components/watering-garden";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import LibrarySessionPage from "@/components/library-session-page";
import { SponsorSlot } from "@/components/sponsor-pill";
import { packageDownload, packageName } from "@/lib/avatar-package";
import { getInitialLibrarySession } from "@/lib/library-session-server";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, LAST_CONTENT_UPDATE, SITE_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "./docs.css";

const DOCS_TITLE = "Docs — React, Next.js RSC & Avatar API";
const DOCS_DESCRIPTION = "Drop-in animated, interactive, deterministic SVG avatars for React, Next.js Server Components, Web Components, and strict CSP. A modern zero-dependency replacement for boring-avatars.";

export const metadata: Metadata = buildPageMetadata({
  title: DOCS_TITLE,
  description: DOCS_DESCRIPTION,
  path: "/docs",
  keywords: [
    "winkfold avatars docs",
    "react svg avatar component",
    "nextjs server components avatar",
    "strict csp avatars",
    "free avatar url api",
    "boring-avatars migration",
  ],
});

const DOCS_FAQS = [
  {
    q: "How do I switch from boring-avatars?",
    a: [
      "Uninstall `boring-avatars`, install `@winkfold/avatars`, then update your import.",
      'Keep your `name`, `size`, `colors`, `square`, and `title` props. Use `colors="boring"` for the classic palette.',
    ],
  },
  {
    q: "Does Winkfold work with Next.js and React Server Components?",
    a: [
      "Yes. In the App Router, import from `@winkfold/avatars/server` to render inline SVGs on the server with 0 KB of client JavaScript.",
    ],
  },
  {
    q: "Can I use a strict Content Security Policy (CSP)?",
    a: [
      "Yes. Import `@winkfold/avatars/styles.css` and set `embedStyles={false}` on the avatar or on `WinkfoldProvider` to avoid inline `<style>` tags.",
      "To keep inline styles, pass a CSP `nonce` instead.",
    ],
  },
  {
    q: "Can I use Winkfold without React?",
    a: [
      "For Vue, Svelte, or Astro, import `@winkfold/avatars/web/register` to use the `<winkfold-avatar>` Web Component.",
      "For SVG strings, use `@winkfold/avatars/core`.",
      "For images, use `/api/avatar`. Add `&format=png` for emails and Open Graph cards.",
    ],
  },
  {
    q: "Is Winkfold free for commercial projects?",
    a: [
      `Yes. The MIT license covers the package and all ${catalog.length} handcrafted SVG avatars. The package has zero runtime dependencies.`,
    ],
  },
] as const;

const DOCS_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Docs", path: "/docs" },
    ]),
    {
      "@type": "TechArticle",
      "@id": `${SITE_URL}/docs#article`,
      headline: DOCS_TITLE,
      description: DOCS_DESCRIPTION,
      url: `${SITE_URL}/docs`,
      dateModified: LAST_CONTENT_UPDATE,
      image: `${SITE_URL}/opengraph-image.png`,
      inLanguage: "en-US",
      author: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#software` },
    },
    buildFaqJsonLd(DOCS_FAQS),
  ],
};

const STRICT_CSP_SNIPPET = `import "@winkfold/avatars/styles.css";
import { WinkfoldProvider, BlocksAvatarGroup } from "@winkfold/avatars/blocks";

export function StrictCspTeam({ users }: { users: string[] }) {
  return (
    <WinkfoldProvider embedStyles={false}>
      <BlocksAvatarGroup names={users} max={4} interactive />
    </WinkfoldProvider>
  );
}`;

const GROUP_NAMES = ["Ananya", "Tara", "Cleo", "Mae", "Kit", "Theo", "Grace"] as const;
const GROUP_SNIPPET = `import { AvatarGroup } from "@winkfold/avatars";

<AvatarGroup
  names={["Ananya", "Tara", "Cleo", "Mae", "Kit", "Theo", "Grace"]}
  variant="blocks"
  avoidDuplicates
  size={44}
  max={4}
  shape="circle"
  interactive
/>`;

const PACK_COUNTS = catalog.reduce<Record<AvatarPack, number>>(
  (acc, item) => {
    if (item.pack in acc) acc[item.pack as AvatarPack] += 1;
    return acc;
  },
  { doodles: 0, blocks: 0, profiles: 0, bloom: 0, stamps: 0, pixels: 0, blots: 0 }
);

const SUBPATH_PACKS = [
  { id: "blocks", label: "Blocks", comp: "BlocksAvatar", desc: `${PACK_COUNTS.blocks} blocks`, meta: "~15 KB gz", avatar: "blocks/cheeky-bleb" },
  { id: "profiles", label: "Profiles", comp: "ProfilesAvatar", desc: `${PACK_COUNTS.profiles} portraits`, meta: "~30 KB gz", avatar: "profiles/tabby-cat" },
  { id: "doodles", label: "Doodles", comp: "DoodlesAvatar", desc: `${PACK_COUNTS.doodles} faces`, meta: "~34 KB gz", avatar: "doodles/starry-grin" },
  { id: "bloom", label: "Bloom", comp: "BloomAvatar", desc: `${PACK_COUNTS.bloom} gradient faces`, meta: "custom palettes", avatar: "bloom/chuckle" },
  { id: "stamps", label: "Stamps", comp: "StampsAvatar", desc: `${PACK_COUNTS.stamps} perforated stamps`, meta: "~3 KB gz", avatar: "stamps/wink" },
  { id: "pixels", label: "Pixels", comp: "PixelsAvatar", desc: `${PACK_COUNTS.pixels} pixel sprites`, meta: "~7 KB gz", avatar: "pixels/beret" },
  { id: "blots", label: "Blots", comp: "BlotsAvatar", desc: `${PACK_COUNTS.blots} ink faces`, meta: "~7 KB gz", avatar: "blots/mlem" },
] as const satisfies readonly { id: AvatarPack; label: string; comp: string; desc: string; meta: string; avatar: string }[];

const EXTRA_SUBPATHS = [
  { subpath: "server", copy: 'import Avatar, { BlocksAvatar } from "@winkfold/avatars/server";', meta: "0 KB client", avatar: "blocks/zen-bliss", shape: "squircle" as const, motion: "off" as const, desc: <>React Server Components · zero client JS</> },
  { subpath: "web", copy: 'import "@winkfold/avatars/web/register";', meta: "web component", avatar: "profiles/round-frames", shape: "circle" as const, motion: "hover" as const, desc: <><code>&lt;winkfold-avatar&gt;</code> &amp; <code>mountAvatar</code></> },
  { subpath: "styles.css", copy: 'import "@winkfold/avatars/styles.css";', meta: "strict CSP", avatar: "doodles/sparkling", shape: "circle" as const, motion: "hover" as const, desc: <>Shared animation CSS · pair with <code>embedStyles={"{false}"}</code></> },
  { subpath: "core", copy: 'import { renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet } from "@winkfold/avatars/core";', meta: "no react", avatar: "doodles/winking", shape: "circle" as const, motion: "off" as const, desc: <><code>renderAvatarSvg</code>, <code>renderAvatarDataUri</code> &amp; <code>buildAvatarStylesheet</code></> },
] as const;

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "installation", label: "Installation" }, { id: "usage", label: "Usage" },
  { id: "migration", label: "boring-avatars" }, { id: "props", label: "Props" },
  { id: "avatar-group", label: "AvatarGroup" }, { id: "subpaths", label: "Subpaths" },
  { id: "server-api", label: "URL API" }, { id: "faq", label: "FAQ" },
];

const WILDFLOWERS = [
  { id: "blush-spray", x: 33, y: 17, rootX: 13 }, { id: "blue-star", x: 101, y: 54, rootX: 53 },
  { id: "golden-spray", x: 45, y: 104, rootX: 53 }, { id: "coral-poppy", x: 145, y: 97, rootX: 139 },
  { id: "periwinkle-daisy", x: 211, y: 77, rootX: 214 }, { id: "tall-buttercup", x: 337, y: 53, rootX: 346 },
  { id: "little-buttercup", x: 268, y: 104, rootX: 306 }, { id: "field-buttercup", x: 368, y: 104, rootX: 346 },
  { id: "cornflower", x: 461, y: 70, rootX: 445 }, { id: "lavender-buds", x: 407, y: 116, rootX: 441 },
  { id: "orange-cup", x: 554, y: 102, rootX: 545 },
] as const;

export default async function DocsPage() {
  const [{ titleSponsor, packSponsors }, session] = await Promise.all([
    getLiveSponsors(), getInitialLibrarySession(),
  ]);
  return (
    <LibrarySessionPage className="wf-docs" {...session}>
      <JsonLd data={DOCS_JSON_LD} />
      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Docs</h1>
          <div className="wf-docs-subtitle-row">
            <code>@winkfold/avatars</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{catalog.length} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>zero deps</span>
          </div>
        </div>
        <p className="wf-docs-summary">
          Animated inline SVG avatars for React with deterministic palettes, cursor eye-tracking, and SSR support. Install from{" "}
          <a href={`https://www.npmjs.com/package/${packageName}`} target="_blank" rel="noreferrer" className="wf-docs-link">npm</a>, download the{" "}
          <a href={packageDownload} className="wf-docs-link">tarball</a>, or hit{" "}
          <UrlApiLink /> directly.
        </p>
        <div className="wf-docs-intro-sponsor">
          <SponsorSlot sponsor={titleSponsor} href="/sponsor/checkout/title" label={titleSponsor ? "Sponsor" : "Title sponsor"} placeholder="Your brand" placeholderTagline="A short one-line tagline about what you’re building." hint="Become the Title Sponsor · $49 for 3 months" variant="banner" />
        </div>
      </header>

      <div className="wf-docs-sections">
        <DocsToc items={TOC_ITEMS} />

        <section className="wf-docs-section" aria-label="Try a name"><NamePlayground /></section>

        <section className="wf-docs-section" aria-labelledby="installation">
          <h2 id="installation" className="wf-docs-section-title">Installation</h2>
          <CodeBlock language="bash" code={`npm install ${packageName}`} />
        </section>

        <section className="wf-docs-section" aria-labelledby="usage">
          <div className="wf-docs-section-header">
            <h2 id="usage" className="wf-docs-section-title">Usage</h2>
            <p className="wf-docs-lead">Pass any name, email, or user ID. Drop-in compatible with <code>boring-avatars</code>.</p>
          </div>
          <IdentityExample kind="usage" />
        </section>

        <section className="wf-docs-section wf-docs-migration" aria-labelledby="migration">
          <div className="wf-docs-section-header">
            <h2 id="migration" className="wf-docs-section-title">Migrating from boring-avatars</h2>
            <p className="wf-docs-lead">
              Swap the import and pick a pack. Read the{" "}
              <IntentLink href="/docs/boring-avatars-alternative" className="wf-docs-link">full boring-avatars comparison &amp; migration guide</IntentLink>{" "}
              or see{" "}
              <a href="https://github.com/adityakodez/winkfold/blob/main/MIGRATION.md" target="_blank" rel="noreferrer" className="wf-docs-link">MIGRATION.md</a>{" "}
              for <code>v1</code>&nbsp;→&nbsp;<code>v2</code> notes.
            </p>
          </div>
          <MigrationExample />
          <div className="wf-docs-section-header">
            <h3 className="wf-docs-prop-title">Winkfold only</h3>
            <p className="wf-docs-lead">
              Pin a character with <code>avatar</code>, control animation with <code>motion</code>, or enable eye tracking with <code>interactive</code>. Pass a photo to <code>src</code> and the SVG appears if the photo fails to load.
            </p>
            <p className="wf-docs-lead">
              For strict CSP, use <code>WinkfoldProvider</code> to pass a <code>nonce</code> or load the stylesheet separately with <code>embedStyles={"{false}"}</code>.
            </p>
          </div>
          <CodeBlock language="tsx" code={STRICT_CSP_SNIPPET} />
        </section>

        <section className="wf-docs-section" aria-labelledby="props">
          <h2 id="props" className="wf-docs-section-title">Props</h2>
          <div className="wf-docs-props">
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Name</h3></div>
              <p className="wf-docs-lead">Used to deterministically pick the avatar. Can be a username, email, or any string.</p>
              <IdentityExample kind="name" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Variant</h3><span className="wf-docs-prop-default">default &quot;all&quot;</span></div>
              <p className="wf-docs-lead">Chooses the collection: <code>doodles</code>, <code>blocks</code>, <code>profiles</code>, <code>bloom</code>, <code>stamps</code>, <code>pixels</code>, or <code>blots</code>. The default <code>all</code> pool includes Doodles, Blocks, and Profiles.</p>
              <IdentityExample kind="variant" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Size</h3><span className="wf-docs-prop-default">default 40</span></div>
              <p className="wf-docs-lead">Sets the rendered pixel size of the avatar. Defaults to <code>40</code>.</p>
              <IdentityExample kind="size" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Shape</h3><span className="wf-docs-prop-default">default &quot;auto&quot;</span></div>
              <p className="wf-docs-lead">Clips the avatar to <code>circle</code>, <code>squircle</code>, <code>square</code>, or <code>auto</code> (native silhouette).</p>
              <IdentityExample kind="shape" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Colors</h3></div>
              <p className="wf-docs-lead">Pass a preset from <code>PALETTES</code> or any array of hex colors to recolor avatars deterministically.</p>
              <IdentityExample kind="colors" />
            </div>

            <div className="wf-docs-prop" id="season">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Season</h3><span className="wf-docs-prop-default">optional</span></div>
              <p className="wf-docs-lead">Keep the same face all year. Pick a season to pin the artwork, or use <code>auto</code> to change it on March 1, June 1, September 1 and December 1 at midnight UTC. Omit <code>season</code> for the original.</p>
              <SeasonExample />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Motion</h3><span className="wf-docs-prop-default">default &quot;auto&quot;</span></div>
              <p className="wf-docs-lead">Controls SVG animation: <code>auto</code>, <code>hover</code>, <code>always</code>, or <code>off</code>.</p>
              <IdentityExample kind="motion" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Interactive</h3><span className="wf-docs-prop-default">default false</span></div>
              <p className="wf-docs-lead">Adds subtle cursor eye-tracking on blocks and stamps, ink-press beats on stamps, reactions on profiles, and tilt on doodles, bloom, pixels, and blots.</p>
              <IdentityExample kind="interactive" />
            </div>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="avatar-group">
          <div className="wf-docs-section-header">
            <h2 id="avatar-group" className="wf-docs-section-title">AvatarGroup</h2>
            <p className="wf-docs-lead">Stack avatars with <code>max</code> and a clickable <code>+N</code> overflow list. Set <code>avoidDuplicates</code> to try another face when visible members match in both character and color. Photos and pinned avatars stay fixed.</p>
          </div>
          <CodeBlock language="tsx" code={GROUP_SNIPPET} />
          <div className="wf-docs-preview wf-docs-preview-group"><BlocksAvatarGroup names={GROUP_NAMES} avoidDuplicates size={44} max={4} shape="circle" interactive embedStyles={false} /></div>
        </section>

        <section className="wf-docs-section" aria-labelledby="subpaths">
          <div className="wf-docs-section-header">
            <h2 id="subpaths" className="wf-docs-section-title">Subpaths</h2>
            <p className="wf-docs-lead">Import a single pack to keep unused collections out of your bundle.</p>
          </div>
          <ul className="wf-docs-list">
            {SUBPATH_PACKS.map((p) => (
              <CopyImportRow key={p.id} copy={`import { ${p.comp} } from "@winkfold/avatars/${p.id}";`} meta={p.meta} sponsor={packSponsors[p.id]} sponsorHref={`/sponsor/checkout/${p.id}`} sponsorLabel={p.label}>
                <span className="wf-docs-row-main">
                  <Avatar avatar={p.avatar} size={28} motion="hover" embedStyles={false} />
                  <span className="wf-docs-row-text">
                    <span className="wf-docs-row-name"><span className="wf-docs-row-prefix">@winkfold/avatars/</span>{p.id}</span>
                    <span className="wf-docs-row-desc"><code>{p.comp}</code> · {p.desc}</span>
                  </span>
                </span>
              </CopyImportRow>
            ))}
            {EXTRA_SUBPATHS.map((row) => (
              <CopyImportRow key={row.subpath} copy={row.copy} meta={row.meta}>
                <span className="wf-docs-row-main">
                  <Avatar avatar={row.avatar} size={28} shape={row.shape} motion={row.motion} embedStyles={false} />
                  <span className="wf-docs-row-text">
                    <span className="wf-docs-row-name"><span className="wf-docs-row-prefix">@winkfold/avatars/</span>{row.subpath}</span>
                    <span className="wf-docs-row-desc">{row.desc}</span>
                  </span>
                </span>
              </CopyImportRow>
            ))}
          </ul>
        </section>

        <section className="wf-docs-section" aria-labelledby="server-api">
          <div className="wf-docs-section-header">
            <h2 id="server-api" className="wf-docs-section-title">URL API &amp; Core</h2>
            <p className="wf-docs-lead">Embed via <code>/api/avatar</code> (add <code>&amp;format=png</code> for emails and OG cards) or generate SVG strings outside React. Use <code>&amp;season=auto</code> for the current season at request time. Downloaded files keep that artwork.</p>
          </div>
          <UrlApiExample />
        </section>

        <section className="wf-docs-section" aria-labelledby="faq">
          <h2 id="faq" className="wf-docs-section-title">FAQ</h2>
          <DocsFaq items={DOCS_FAQS} />
        </section>
      </div>
      <WateringGarden source="/react-wildflowers.svg" viewBox="0 -10 600 161" plants={WILDFLOWERS} />
    </LibrarySessionPage>
  );
}
