import type { Metadata } from "next";
// The live demos already load this renderer. Pass avatar IDs instead of duplicating each SVG in the RSC payload.
import Avatar from "@winkfold/avatars/art/react";
import { BlotsAvatarGroup } from "@winkfold/avatars/blots";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { hasSponsorProduct } from "@/lib/sponsor-placements";
import catalog from "@winkfold/avatars/catalog";
import "@/app/avatar-base.css";
import AskChatGPT from "@/components/ask-chatgpt";
import CodeBlock from "@/components/code-block";
import { CopyImportRow, IdentityExample, NamePlayground, ChoiceExample, TeamExample, UrlApiLink, UrlApiExample } from "@/components/docs-demos";
import { DocsToc, type DocsTocGroup } from "@/components/docs-toc";
import DocsFaq, { buildFaqJsonLd } from "@/components/docs-faq";
import DeferredAvatarStyles from "@/components/deferred-avatar-styles";
import { DisclosureChevron } from "@/components/icons";
import WateringGarden from "@/components/watering-garden";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import LibrarySessionPage from "@/components/library-session-page";
import { SponsorSlot } from "@/components/sponsor-pill";
import { packageDownload, packageName } from "@/lib/avatar-package";
import { getInitialLibrarySession } from "@/lib/library-session-server";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, GITHUB_URL, LAST_CONTENT_UPDATE, SITE_URL } from "@/lib/site";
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
      'For interactive avatars, pass a preset like `colors="vivid"`. To read palette values in a Server Component, import `PALETTES` from `@winkfold/avatars/core`.',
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

const STRICT_CSP_SNIPPET = `import "@winkfold/avatars/styles/blots.css";
import { WinkfoldProvider, BlotsAvatarGroup } from "@winkfold/avatars/blots";

export function StrictCspTeam({ users }: { users: string[] }) {
  return (
    <WinkfoldProvider embedStyles={false}>
      <BlotsAvatarGroup names={users} max={4} interactive />
    </WinkfoldProvider>
  );
}`;

const GROUP_NAMES = ["Ananya", "Tara", "Cleo", "Mae", "Kit", "Theo", "Grace"] as const;
const GROUP_MAX = 4;
const GROUP_SNIPPET = `import { BlotsAvatarGroup } from "@winkfold/avatars/blots";

<BlotsAvatarGroup
  names={[${GROUP_NAMES.map(name => JSON.stringify(name)).join(", ")}]}
  avoidDuplicates
  size={44}
  max={${GROUP_MAX}}
  shape="circle"
  interactive
/>`;

const ASSIGN_SNIPPET = `import { assignAvatars } from "@winkfold/avatars/assign";
import { BauhausAvatarGroup } from "@winkfold/avatars/bauhaus";

const team = [
  { id: "u3", name: "Ada" }, { id: "u7", name: "Sam" },
  { id: "u29", name: "Mia" }, { id: "u20", name: "Leo" },
];
// In your app, load these saved IDs from your database.
const existing = {
  u3: "bauhaus/nova",
  u7: "bauhaus/streak",
  u29: "bauhaus/dizzy",
};
const { assignments, unassigned } = assignAvatars(
  team.map(user => user.id),
  { variant: "bauhaus", existing }
);

if (unassigned.length) throw new Error("No free Bauhaus avatars");
// Save assignments by user ID before rendering.
const members = team.map(({ id, name }) => ({
  name, avatar: assignments[id]!
}));

export function Team() {
  return <BauhausAvatarGroup names={members} shape="auto" />;
}`;

const SUBPATH_PACKS = LIBRARY_PACKS.map(({ id, label, component, unit, sampleId, bundleSize }) => ({
  id, label, comp: component, avatar: sampleId, meta: bundleSize,
  desc: `${catalog.filter(item => item.pack === id).length} ${unit}`,
}));

const EXTRA_SUBPATHS = [
  { subpath: "server", copy: 'import Avatar, { BauhausAvatar } from "@winkfold/avatars/server";', meta: "0 KB client", avatar: "bauhaus/clover", shape: "squircle" as const, motion: "off" as const, desc: <>React Server Components · zero client JS</> },
  { subpath: "web", copy: 'import "@winkfold/avatars/web/register";', meta: "web component", avatar: "profiles/round-frames", shape: "circle" as const, motion: "hover" as const, desc: <><code>&lt;winkfold-avatar&gt;</code> &amp; <code>mountAvatar</code></> },
  { subpath: "styles.css", copy: 'import "@winkfold/avatars/styles.css";', meta: "strict CSP", avatar: "blots/starstruck", shape: "circle" as const, motion: "hover" as const, desc: <>Shared animation CSS · pair with <code>embedStyles={"{false}"}</code></> },
  { subpath: "core", copy: 'import { renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet } from "@winkfold/avatars/core";', meta: "no react", avatar: "bauhaus/streak", shape: "circle" as const, motion: "off" as const, desc: <><code>renderAvatarSvg</code>, <code>renderAvatarDataUri</code> &amp; <code>buildAvatarStylesheet</code></> },
] as const;

const TOC_GROUPS: readonly DocsTocGroup[] = [
  {
    label: "Getting started",
    links: [
      { id: "installation", label: "Installation" },
      { id: "usage", label: "Usage" },
    ],
  },
  {
    label: "Customization",
    links: [
      { id: "props", label: "Props" },
      { id: "interactions", label: "Interactions" },
    ],
  },
  {
    label: "Working with teams",
    links: [
      { id: "avatar-group", label: "AvatarGroup" },
      { id: "assign-avatars", label: "Persistent avatars" },
    ],
  },
  {
    label: "Reference",
    links: [
      { id: "subpaths", label: "Package imports" },
      { id: "strict-csp", label: "Strict CSP" },
      { id: "server-api", label: "URL API & Core" },
      { id: "faq", label: "FAQ" },
    ],
  },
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
      <DeferredAvatarStyles />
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
        <AskChatGPT
          question="Why use Winkfold?"
          prompt="Ask about my stack and current avatar setup first. After I reply, explain the tradeoffs and whether switching makes sense."
        />
        <div className="wf-docs-intro-sponsor">
          <SponsorSlot sponsor={titleSponsor} href="/sponsor/checkout/title" label={titleSponsor ? "Sponsor" : "Title sponsor"} placeholder="Your brand" placeholderTagline="A short one-line tagline about what you’re building." hint="Become the Title Sponsor · $49 for 3 months" variant="banner" />
        </div>
      </header>

      <div className="wf-docs-sections">
        <DocsToc groups={TOC_GROUPS} />

        <section className="wf-docs-section" aria-label="Try a name"><NamePlayground packSponsors={packSponsors} /></section>

        <section className="wf-docs-section" aria-labelledby="installation">
          <h2 id="installation" className="wf-docs-section-title">Installation</h2>
          <CodeBlock language="bash" code={`npm install ${packageName}`} />
          <p id="migration" className="wf-docs-guides">
            <a href={`${GITHUB_URL}/blob/main/MIGRATION.md#upgrading-winkfold`} className="wf-docs-link">Upgrading Winkfold?</a>
            <IntentLink href="/docs/boring-avatars-alternative" className="wf-docs-link">Switching from boring-avatars?</IntentLink>
          </p>
        </section>

        <section className="wf-docs-section" aria-labelledby="usage">
          <div className="wf-docs-section-header">
            <h2 id="usage" className="wf-docs-section-title">Usage</h2>
            <p className="wf-docs-lead">Pass any name, email, or user ID. Import one pack to keep the client bundle small.</p>
          </div>
          <IdentityExample kind="usage" />
        </section>

        <section className="wf-docs-section" aria-labelledby="props">
          <div className="wf-docs-section-header">
            <h2 id="props" className="wf-docs-section-title">Props</h2>
            <p className="wf-docs-lead">Use a full ID like <code>avatar=&quot;bauhaus/dizzy&quot;</code> to pin a face. Pass a photo URL to <code>src</code> to show the photo with the avatar as a fallback.</p>
          </div>
          <div className="wf-docs-props">
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Name</h3></div>
              <p className="wf-docs-lead">Used to deterministically pick the avatar. Can be a username, email, or any string.</p>
              <IdentityExample kind="name" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Variant</h3><span className="wf-docs-prop-default">default &quot;all&quot;</span></div>
              <p className="wf-docs-lead">To switch packs, import <code>Avatar</code> from <code>@winkfold/avatars</code>. The default <code>all</code> pool includes Doodles, Blocks, and Profiles. Omit <code>variant</code> on <a className="wf-docs-link" href="#subpaths">pack components</a>.</p>
              <IdentityExample kind="variant" />
            </div>

            <div className="wf-docs-prop" id="collection">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Collection</h3><span className="wf-docs-prop-default">optional</span></div>
              <p className="wf-docs-lead">Pick a mood across all eight packs, or add <code>variant=&quot;blocks&quot;</code> to stay in one pack. Choose <code>collection=&quot;all&quot;</code> for the full catalog. Omit the prop to keep existing name assignments.</p>
              <ChoiceExample kind="collection" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Size</h3><span className="wf-docs-prop-default">default 40</span></div>
              <p className="wf-docs-lead">Sets the rendered pixel size of the avatar. Defaults to <code>40</code>.</p>
              <IdentityExample kind="size" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Shape</h3><span className="wf-docs-prop-default">default &quot;auto&quot;</span></div>
              <p className="wf-docs-lead">Choose <code>circle</code>, <code>squircle</code> or <code>square</code> for a framed avatar. Bauhaus avatars add a third shade along the lower rim. Use <code>auto</code> for the original silhouette.</p>
              <IdentityExample kind="shape" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Colors</h3></div>
              <p className="wf-docs-lead">Pass a preset name like <code>colors=&quot;vivid&quot;</code> or an array of hex colors. Both work in Next.js Server Components.</p>
              <IdentityExample kind="colors" />
            </div>

            <div className="wf-docs-prop" id="season">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Season</h3><span className="wf-docs-prop-default">optional</span></div>
              <p className="wf-docs-lead">Keep the same face all year. Pick a season to pin the artwork, or use <code>auto</code> to change it on March 1, June 1, September 1 and December 1 at midnight UTC. Omit <code>season</code> for the original.</p>
              <ChoiceExample kind="season" />
            </div>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="interactions">
          <h2 id="interactions" className="wf-docs-section-title">Interactions</h2>
          <div className="wf-docs-props">
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Motion</h3><span className="wf-docs-prop-default">default &quot;auto&quot;</span></div>
              <p className="wf-docs-lead">Controls SVG animation: <code>auto</code>, <code>hover</code>, <code>always</code>, or <code>off</code>.</p>
              <IdentityExample kind="motion" />
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head"><h3 className="wf-docs-prop-title">Interactive</h3><span className="wf-docs-prop-default">default false</span></div>
              <p className="wf-docs-lead">Blocks and Stamps follow your cursor. Click a stamp for an ink press or a profile to change its expression. Other packs tilt with the cursor and pop on click.</p>
              <IdentityExample kind="interactive" />
            </div>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="avatar-group">
          <div className="wf-docs-section-header">
            <h2 id="avatar-group" className="wf-docs-section-title">AvatarGroup</h2>
            <p className="wf-docs-lead">Set <code>max</code> to choose how many faces appear at first. Click <code>+N</code> to reveal the rest in the same row. Hover or focus a face to see its name. <code>avoidDuplicates</code> tries another face when two members share a character and color.</p>
          </div>
          <CodeBlock language="tsx" code={GROUP_SNIPPET} />
          <div className="wf-docs-preview wf-docs-preview-group">
            <div className="wf-docs-stack">
              <BlotsAvatarGroup names={GROUP_NAMES} avoidDuplicates size={44} max={GROUP_MAX} shape="circle" interactive embedStyles={false} />
            </div>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="assign-avatars">
          <div className="wf-docs-section-header">
            <h2 id="assign-avatars" className="wf-docs-section-title">Persistent team avatars</h2>
            <p className="wf-docs-lead">Mia and Leo would normally get the same face. See what happens to Mia’s avatar when Leo joins the team.</p>
          </div>
          <TeamExample />
          <details className="wf-team-code">
            <summary className="wf-docs-disclosure">
              <DisclosureChevron />
              View code
            </summary>
            <p className="wf-docs-lead">Run <code>assignAvatars</code> on the server with the full team. Save the results by user ID and pass them back as <code>existing</code> when the team changes.</p>
            <CodeBlock language="tsx" code={ASSIGN_SNIPPET} />
            <p className="wf-docs-lead">When a pack runs out of faces, the remaining IDs appear in <code>unassigned</code> with a null assignment. Serialize updates per team to prevent simultaneous requests from claiming the same face.</p>
          </details>
        </section>

        <section className="wf-docs-section" aria-labelledby="subpaths">
          <div className="wf-docs-section-header">
            <h2 id="subpaths" className="wf-docs-section-title">Package imports</h2>
            <p className="wf-docs-lead">Import a single pack to keep unused collections out of your bundle.</p>
          </div>
          <ul className="wf-docs-list">
            {SUBPATH_PACKS.map((p) => (
              <CopyImportRow key={p.id} copy={`import { ${p.comp} } from "@winkfold/avatars/${p.id}";`} meta={p.meta} sponsor={packSponsors[p.id]} sponsorHref={hasSponsorProduct(p.id) ? `/sponsor/checkout/${p.id}` : undefined} sponsorLabel={p.label}>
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

        <section className="wf-docs-section" aria-labelledby="strict-csp">
          <div className="wf-docs-section-header">
            <h2 id="strict-csp" className="wf-docs-section-title">Strict CSP</h2>
            <p className="wf-docs-lead">If your Content Security Policy blocks inline styles, load the pack stylesheet and disable embedded styles. You can also pass a <code>nonce</code> to <code>WinkfoldProvider</code>.</p>
          </div>
          <CodeBlock language="tsx" code={STRICT_CSP_SNIPPET} />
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
