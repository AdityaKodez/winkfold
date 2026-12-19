import type { Metadata } from "next";
import Avatar from "@winkfold/avatars/server";
import { BlocksAvatarGroup } from "@winkfold/avatars/blocks";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import catalog from "@winkfold/avatars/catalog";
import "@winkfold/avatars/styles.css";
import CodeBlock from "@/components/code-block";
import DocsFaq, { buildFaqJsonLd } from "@/components/docs-faq";
import GardenIllustration from "@/components/garden-illustration";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import LinkArrow from "@/components/link-arrow";
import { packageName, packageVersion } from "@/lib/avatar-package";
import { PACKS } from "@/lib/avatar-packs";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, GITHUB_URL, LAST_CONTENT_UPDATE, SITE_URL } from "@/lib/site";
import "../docs.css";

export const revalidate = 300;

const PAGE_TITLE = "boring-avatars Alternative for React & Next.js";
const PAGE_DESCRIPTION = `Drop-in zero-dependency replacement for boring-avatars with ${catalog.length} animated SVG avatars, cursor eye-tracking, React Server Components (0 KB client JS), strict CSP, and a free URL API.`;

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: "/docs/boring-avatars-alternative",
  type: "article",
  keywords: [
    "boring-avatars alternative",
    "boring-avatars replacement",
    "migrate from boring-avatars",
    "animated boring-avatars",
    "boring-avatars nextjs server components",
    "react deterministic svg avatars",
  ],
});

const SWAP_SNIPPET = `npm uninstall boring-avatars
npm install ${packageName}`;

const IMPORT_SNIPPET = `// Before (boring-avatars)
// import Avatar from "boring-avatars";
// <Avatar size={40} name="Maria Mitchell" variant="beam" colors={["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"]} />

// After (@winkfold/avatars)
import Avatar from "${packageName}";

export function UserAvatar({ name }: { name: string }) {
  return (
    <Avatar
      size={40}
      name={name}
      variant="blocks"
      colors="boring"
      shape="circle"
      interactive
    />
  );
}`;

const RSC_SNIPPET = `import "${packageName}/styles.css";
import { Avatar, BlocksAvatarGroup } from "${packageName}/server";

export function TeamRoster({ members }: { members: string[] }) {
  return (
    <>
      <Avatar name="Maria Mitchell" variant="blocks" shape="circle" embedStyles={false} />
      <BlocksAvatarGroup names={members} max={4} shape="circle" embedStyles={false} />
    </>
  );
}`;

const COMPARISON_ROWS = [
  { feature: "Deterministic from name / email", boring: "Yes", winkfold: "Yes (same prop API)" },
  { feature: "Artwork & styles", boring: "6 procedural geometric patterns", winkfold: `${catalog.length} handcrafted animated SVG characters across 8 packs` },
  { feature: "Animation & micro-interactions", boring: "Static SVG only", winkfold: "Idle SVG motion, cursor eye-tracking, portrait reactions, reduced-motion aware" },
  { feature: "React Server Components", boring: "Client component", winkfold: "Native @winkfold/avatars/server subpath with 0 KB client JS" },
  { feature: "Strict CSP (no unsafe-inline)", boring: "Inline SVG attributes", winkfold: "embedStyles={false} + static CSS or nonce via <WinkfoldProvider>" },
  { feature: "Non-React frameworks", boring: "React only", winkfold: "Web Components (<winkfold-avatar>), zero-React core, and hosted SVG/PNG API" },
  { feature: "Avatar stacks & photo fallback", boring: "Manual", winkfold: "Built-in <AvatarGroup /> with avoidDuplicates and src photo fallback" },
  { feature: "Dependencies & license", boring: "Zero deps · MIT", winkfold: "Zero deps · MIT (code and all SVG art)" },
] as const;

const PROP_MAP_ROWS = [
  { oldProp: "name", newProp: "name", note: "Deterministic seed string (username, email, or user ID)." },
  { oldProp: "size", newProp: "size", note: "Pixel number or CSS length; defaults to 40." },
  { oldProp: "colors", newProp: "colors", note: "Pass any hex/CSS array or colors=\"boring\" to keep the classic boring-avatars palette." },
  { oldProp: "square", newProp: "square or shape", note: "square={true} maps to square, square={false} to circle; shape adds squircle and auto." },
  { oldProp: "variant", newProp: "variant", note: "Choose all, doodles, blocks, profiles, bloom, stamps, pixels, blots, or bauhaus (beam -> blocks, marble -> bloom, pixel -> pixels)." },
  { oldProp: "title", newProp: "title", note: "Adds an accessible <title>; pass true for name or a custom string." },
] as const;

const MIGRATION_FAQS = [
  {
    q: "Is Winkfold a drop-in replacement for boring-avatars?",
    a: [
      "Yes. Switch the import to `@winkfold/avatars` and set `variant` to a Winkfold pack like `blocks` or `pixels`.",
      'Keep your `name`, `size`, `colors`, `square`, and `title` props. Use `colors="boring"` for the classic palette.',
    ],
  },
  {
    q: "Does Winkfold work in Next.js Server Components?",
    a: [
      "Yes. In the App Router, import from `@winkfold/avatars/server` to render inline SVGs on the server with 0 KB of client JavaScript.",
      "For a strict Content Security Policy, import `@winkfold/avatars/styles.css` and set `embedStyles={false}`.",
    ],
  },
  {
    q: "How big is the bundle for a single pack?",
    a: [
      "Each pack has its own tree-shakeable import. For example, `@winkfold/avatars/stamps` is about 3 KB gzipped.",
      "Other gzipped sizes are about 7 KB for `pixels`, 15 KB for `blocks`, 30 KB for `profiles`, and 34 KB for `doodles`.",
    ],
  },
  {
    q: "Can I generate deterministic avatars without React?",
    a: [
      "Yes. Use the `<winkfold-avatar>` Web Component, generate SVG strings with `@winkfold/avatars/core`, or use the free `/api/avatar` endpoint.",
      "Add `&format=png` to the URL for emails and Open Graph cards.",
    ],
  },
] as const;

const WILDFLOWERS = [
  { id: "blush-spray", x: 33, y: 17, rootX: 13 }, { id: "blue-star", x: 101, y: 54, rootX: 53 },
  { id: "golden-spray", x: 45, y: 104, rootX: 53 }, { id: "coral-poppy", x: 145, y: 97, rootX: 139 },
  { id: "periwinkle-daisy", x: 211, y: 77, rootX: 214 }, { id: "tall-buttercup", x: 337, y: 53, rootX: 346 },
  { id: "little-buttercup", x: 268, y: 104, rootX: 306 }, { id: "field-buttercup", x: 368, y: 104, rootX: 346 },
  { id: "cornflower", x: 461, y: 70, rootX: 445 }, { id: "lavender-buds", x: 407, y: 116, rootX: 441 },
  { id: "orange-cup", x: 554, y: 102, rootX: 545 },
] as const;

const SAMPLE_NAMES = ["Maria Mitchell", "Ada Lovelace", "Alan Turing", "Grace Hopper", "Katherine Johnson", "Hedy Lamarr"] as const;

const PAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Docs", path: "/docs" },
      { name: "boring-avatars Alternative", path: "/docs/boring-avatars-alternative" },
    ]),
    {
      "@type": "TechArticle",
      "@id": `${SITE_URL}/docs/boring-avatars-alternative#article`,
      headline: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      url: `${SITE_URL}/docs/boring-avatars-alternative`,
      dateModified: LAST_CONTENT_UPDATE,
      image: `${SITE_URL}/opengraph-image.png`,
      inLanguage: "en-US",
      author: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#software` },
    },
    buildFaqJsonLd(MIGRATION_FAQS),
  ],
};

export default function BoringAvatarsAlternativePage() {
  return (
    <main className="wf-docs">
      <JsonLd data={PAGE_JSON_LD} />

      <IntentLink href="/docs" className="wf-docs-breadcrumb">
        <LinkArrow direction="left" /> Docs
      </IntentLink>

      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">A drop-in boring-avatars alternative</h1>
          <div className="wf-docs-subtitle-row">
            <code>{packageName}</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>v{packageVersion}</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{catalog.length} animated SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>zero deps</span>
          </div>
        </div>
        <p className="wf-docs-summary">
          Keep deterministic, name-seeded user avatars—upgrade to handcrafted animated SVG characters, cursor eye-tracking, 0 KB React Server Components, strict CSP support, and a free hosted SVG/PNG URL API.
        </p>
      </header>

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="live-preview">
          <div className="wf-docs-section-header">
            <h2 id="live-preview" className="wf-docs-section-title">Same deterministic seeds, more life</h2>
            <p className="wf-docs-lead">
              Pass <code>colors=&quot;boring&quot;</code> to keep the familiar boring-avatars palette, or switch to any Winkfold pack and color preset. Hover or click the avatars below.
            </p>
          </div>
          <InteractiveAvatarZone>
          <div className="wf-docs-preview-row">
            {PACKS.map((pack, index) => (
              <div key={pack.id} className="wf-docs-preview-item">
                <Avatar
                  name={SAMPLE_NAMES[index] ?? "Maria Mitchell"}
                  variant={pack.id}
                  colors="boring"
                  size={52}
                  shape="circle"
                  data-wf-interactive="true"
                  role="button"
                  tabIndex={0}
                  aria-hidden={undefined}
                  aria-label={`${pack.label} avatar`}
                  embedStyles={false}
                />
                <IntentLink href={`/library/${pack.id}`} className="wf-docs-caption wf-docs-link">
                  {pack.label}
                </IntentLink>
              </div>
            ))}
          </div>
          </InteractiveAvatarZone>
          <div className="wf-docs-preview wf-docs-preview-group">
            <BlocksAvatarGroup
              names={SAMPLE_NAMES}
              colors="boring"
              avoidDuplicates
              size={42}
              max={4}
              shape="circle"
              interactive
              embedStyles={false}
            />
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="comparison">
          <div className="wf-docs-section-header">
            <h2 id="comparison" className="wf-docs-section-title">Winkfold vs boring-avatars</h2>
            <p className="wf-docs-lead">
              Built to feel effortless when migrating an existing React or Next.js codebase.
            </p>
          </div>
          <table className="wf-docs-feature-table">
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">boring-avatars</th>
                <th scope="col">Winkfold</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <th scope="row">{row.feature}</th>
                  <td>{row.boring}</td>
                  <td>{row.winkfold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="wf-docs-section" aria-labelledby="two-step-migration">
          <div className="wf-docs-section-header">
            <h2 id="two-step-migration" className="wf-docs-section-title">Migrate in two minutes</h2>
            <p className="wf-docs-lead">
              Swap the npm package, update the import, and pick one of the 8 packs. Full version notes live in{" "}
              <a href={`${GITHUB_URL}/blob/main/MIGRATION.md`} target="_blank" rel="noreferrer" className="wf-docs-link">
                MIGRATION.md
              </a>.
            </p>
          </div>
          <CodeBlock language="bash" code={SWAP_SNIPPET} />
          <CodeBlock language="tsx" code={IMPORT_SNIPPET} />
        </section>

        <section className="wf-docs-section" aria-labelledby="prop-mapping">
          <div className="wf-docs-section-header">
            <h2 id="prop-mapping" className="wf-docs-section-title">Prop-by-prop compatibility</h2>
            <p className="wf-docs-lead">
              Every core <code>boring-avatars</code> prop maps cleanly without refactoring your user models.
            </p>
          </div>
          <table className="wf-docs-feature-table">
            <thead>
              <tr>
                <th scope="col">boring-avatars</th>
                <th scope="col">@winkfold/avatars</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              {PROP_MAP_ROWS.map((row) => (
                <tr key={row.oldProp}>
                  <th scope="row"><code>{row.oldProp}</code></th>
                  <td><code>{row.newProp}</code></td>
                  <td>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="wf-docs-section" aria-labelledby="rsc-csp">
          <div className="wf-docs-section-header">
            <h2 id="rsc-csp" className="wf-docs-section-title">Zero-JS React Server Components &amp; strict CSP</h2>
            <p className="wf-docs-lead">
              Ship avatars inside Next.js App Router Server Components without sending runtime JavaScript to the browser or relaxing <code>style-src</code>.
            </p>
          </div>
          <CodeBlock language="tsx" code={RSC_SNIPPET} />
        </section>

        <section className="wf-docs-section" aria-labelledby="migration-faq">
          <h2 id="migration-faq" className="wf-docs-section-title">Frequently asked questions</h2>
          <DocsFaq items={MIGRATION_FAQS} />
        </section>

        <section className="wf-docs-section" aria-labelledby="next-steps">
          <h2 id="next-steps" className="wf-docs-section-title">Next steps</h2>
          <p className="wf-docs-lead">
            Explore all {catalog.length} characters in the{" "}
            <IntentLink href="/library" className="wf-docs-link">Avatar Library</IntentLink>{" "}
            or jump straight to the{" "}
            <IntentLink href="/docs" className="wf-docs-link">full API documentation</IntentLink>.
          </p>
        </section>
      </div>

      <GardenIllustration source="/react-wildflowers.svg" viewBox="0 -10 600 161" plants={WILDFLOWERS} />
    </main>
  );
}
