import type { Metadata } from "next";
import Avatar, { AvatarGroup } from "@winkfold/avatars";
import { PALETTES, type AvatarPack } from "@winkfold/avatars/core";
import catalog from "@winkfold/avatars/catalog";
import CodeBlock from "@/components/code-block";
import GardenIllustration from "@/components/garden-illustration";
import { SponsorSlot } from "@/components/sponsor-pill";
import {
  CopyImportRow,
  DocsToc,
  InteractivePreview,
  NamePlayground,
  UrlApiExample,
  type DocsTocItem,
} from "@/components/docs-demos";
import { packageDownload, packageName } from "@/lib/avatar-package";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "./docs.css";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Docs · Winkfold",
  description:
    "Drop-in animated, interactive, deterministic SVG avatars for React. A modern zero-dependency replacement for boring-avatars.",
};

const USAGE_SNIPPET = `import Avatar from "@winkfold/avatars";

export function UserAvatar() {
  return <Avatar name="Maria Mitchell" variant="blocks" size={56} interactive />;
}`;

const GROUP_NAMES = ["Mina", "Jules", "Cleo", "Mae", "Kit", "Theo", "Grace"] as const;

const GROUP_SNIPPET = `import { AvatarGroup } from "@winkfold/avatars";

<AvatarGroup
  names={["Mina", "Jules", "Cleo", "Mae", "Kit", "Theo", "Grace"]}
  size={44}
  max={4}
  shape="circle"
  interactive
/>`;

const CORE_SNIPPET = `import { renderAvatarSvg, PALETTES } from "@winkfold/avatars/core";

const svg = renderAvatarSvg({
  name: "Maria Mitchell",
  variant: "doodles",
  shape: "circle",
  colors: PALETTES.vivid,
  size: 96,
});`;

const VARIANTS: readonly AvatarPack[] = ["doodles", "blocks", "profiles", "bloom"];
const SIZES = [24, 32, 40, 56, 80] as const;
const PALETTE_PREVIEWS = ["vivid", "editorial", "ocean", "mono"] as const;
const SHAPES = ["auto", "circle", "squircle", "square"] as const;

const SUBPATH_PACKS = [
  { id: "blocks", label: "Blocks", comp: "BlocksAvatar", desc: "20 blocks", meta: "~14 KB gz", avatar: "blocks/cheeky-bleb" },
  { id: "profiles", label: "Profiles", comp: "ProfilesAvatar", desc: "32 portraits", meta: "~30 KB gz", avatar: "profiles/tabby-cat" },
  { id: "doodles", label: "Doodles", comp: "DoodlesAvatar", desc: "20 faces", meta: "~34 KB gz", avatar: "doodles/starry-grin" },
  { id: "bloom", label: "Bloom", comp: "BloomAvatar", desc: "8 gradient faces", meta: "custom palettes", avatar: "bloom/chuckle" },
] as const satisfies readonly {
  id: AvatarPack; label: string; comp: string; desc: string; meta: string; avatar: string;
}[];

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "installation", label: "Installation" },
  { id: "usage", label: "Usage" },
  { id: "props", label: "Props" },
  { id: "avatar-group", label: "AvatarGroup" },
  { id: "subpaths", label: "Subpaths" },
  { id: "server-api", label: "URL API" },
];

// Bloom centers and stem roots in react-wildflowers.svg's viewBox coordinates.
const WILDFLOWERS = [
  { id: "blush-spray", x: 33, y: 17, rootX: 13 },
  { id: "blue-star", x: 101, y: 54, rootX: 53 },
  { id: "golden-spray", x: 45, y: 104, rootX: 53 },
  { id: "coral-poppy", x: 145, y: 97, rootX: 139 },
  { id: "periwinkle-daisy", x: 211, y: 77, rootX: 214 },
  { id: "tall-buttercup", x: 337, y: 53, rootX: 346 },
  { id: "little-buttercup", x: 268, y: 104, rootX: 306 },
  { id: "field-buttercup", x: 368, y: 104, rootX: 346 },
  { id: "cornflower", x: 461, y: 70, rootX: 445 },
  { id: "lavender-buds", x: 407, y: 116, rootX: 441 },
  { id: "orange-cup", x: 554, y: 102, rootX: 545 },
] as const;

export default async function DocsPage() {
  const { titleSponsor, packSponsors } = await getLiveSponsors();
  return (
    <main className="wf-docs">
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
          Animated inline SVG avatars for React with deterministic palettes,
          cursor eye-tracking, and SSR support. Install from{" "}
          <a href={`https://www.npmjs.com/package/${packageName}`} target="_blank" rel="noreferrer" className="wf-docs-link">
            npm
          </a>
          , download the{" "}
          <a href={packageDownload} className="wf-docs-link">tarball</a>, or hit{" "}
          <a href="/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=96" className="wf-docs-link">
            /api/avatar
          </a>{" "}
          directly.
        </p>

        <div className="wf-docs-intro-sponsor">
          <SponsorSlot
            sponsor={titleSponsor}
            href="/sponsor/checkout/title"
            label={titleSponsor ? "Sponsor" : "Title sponsor"}
            placeholder="Your brand"
            placeholderTagline="A short one-line tagline about what you’re building."
            hint="Become the Title Sponsor · $49 for 3 months"
            variant="banner"
          />
        </div>
      </header>

      <div className="wf-docs-sections">
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/library/avatar-styles.css" />
        <DocsToc items={TOC_ITEMS} />

        <section className="wf-docs-section" aria-label="Try a name">
          <NamePlayground />
        </section>

        <section className="wf-docs-section" aria-labelledby="installation">
          <h2 id="installation" className="wf-docs-section-title">Installation</h2>
          <CodeBlock language="bash" code={`npm install ${packageName}`} />
        </section>

        <section className="wf-docs-section" aria-labelledby="usage">
          <div className="wf-docs-section-header">
            <h2 id="usage" className="wf-docs-section-title">Usage</h2>
            <p className="wf-docs-lead">
              Pass any name, email, or user ID. Drop-in compatible with <code>boring-avatars</code>.
            </p>
          </div>
          <CodeBlock language="tsx" code={USAGE_SNIPPET} />
          <div className="wf-docs-preview">
            <Avatar name="Maria Mitchell" variant="blocks" size={56} interactive title embedStyles={false} />
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="props">
          <h2 id="props" className="wf-docs-section-title">Props</h2>

          <div className="wf-docs-props">
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Name</h3>
              </div>
              <p className="wf-docs-lead">
                Used to deterministically pick the avatar. Can be a username, email, or any string.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Maria Mitchell" />`} compact />
              <div className="wf-docs-preview">
                <Avatar name="Maria Mitchell" size={52} title embedStyles={false} />
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Variant</h3>
                <span className="wf-docs-prop-default">default &quot;all&quot;</span>
              </div>
              <p className="wf-docs-lead">
                Chooses the collection: <code>doodles</code>, <code>blocks</code>,{" "}
                <code>profiles</code>, or <code>bloom</code>. The default <code>all</code> pool
                includes Doodles, Blocks, and Profiles.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Alice Paul" variant="blocks" />`} compact />
              <div className="wf-docs-preview-row">
                {VARIANTS.map((v) => (
                  <div key={v} className="wf-docs-preview-item">
                    <Avatar name="Alice Paul" variant={v} size={52} motion="hover" embedStyles={false} />
                    <span className="wf-docs-caption">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Size</h3>
                <span className="wf-docs-prop-default">default 40</span>
              </div>
              <p className="wf-docs-lead">
                Sets the rendered pixel size of the avatar. Defaults to <code>40</code>.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Mary Edwards" size={80} />`} compact />
              <div className="wf-docs-preview-row wf-docs-preview-row-baseline">
                {SIZES.map((size) => (
                  <div key={size} className="wf-docs-preview-item">
                    <Avatar name="Mary Edwards" size={size} title={`Mary Edwards (${size}px)`} embedStyles={false} />
                    <span className="wf-docs-caption" data-active={size === 40 ? "true" : undefined}>
                      {size}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Shape</h3>
                <span className="wf-docs-prop-default">default &quot;auto&quot;</span>
              </div>
              <p className="wf-docs-lead">
                Clips the avatar to <code>circle</code>, <code>squircle</code>,{" "}
                <code>square</code>, or <code>auto</code> (native silhouette).
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Ada Lovelace" shape="circle" />`} compact />
              <div className="wf-docs-preview-row">
                {SHAPES.map((shape) => (
                  <div key={shape} className="wf-docs-preview-item">
                    <Avatar avatar="doodles/winking" size={52} shape={shape} embedStyles={false} />
                    <span className="wf-docs-caption">{shape}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Colors</h3>
              </div>
              <p className="wf-docs-lead">
                Pass a preset from <code>PALETTES</code> or any array of hex colors to recolor avatars deterministically.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Ada Lovelace" colors={PALETTES.vivid} shape="circle" />`} compact />
              <div className="wf-docs-preview-row">
                {PALETTE_PREVIEWS.map((palette) => (
                  <div key={palette} className="wf-docs-preview-item">
                    <Avatar
                      name="Ada Lovelace"
                      variant="doodles"
                      colors={PALETTES[palette]}
                      shape="circle"
                      size={48}
                      motion="hover"
                      embedStyles={false}
                      title={`Ada Lovelace (${palette})`}
                    />
                    <span className="wf-docs-caption">{palette}</span>
                    <span className="wf-docs-swatches" aria-hidden="true">
                      {PALETTES[palette].slice(0, 5).map((hex) => (
                        <span key={hex} className="wf-docs-swatch" style={{ background: hex }} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Motion</h3>
                <span className="wf-docs-prop-default">default &quot;auto&quot;</span>
              </div>
              <p className="wf-docs-lead">
                Controls SVG animation: <code>auto</code>, <code>hover</code>, <code>always</code>, or <code>off</code>.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Katherine Johnson" variant="doodles" motion="hover" />`} compact />
              <div className="wf-docs-preview-row">
                <div className="wf-docs-preview-item">
                  <Avatar avatar="doodles/heart-eyes" size={56} motion="hover" title="Heart Eyes" embedStyles={false} />
                  <span className="wf-docs-caption">hover to play</span>
                </div>
              </div>
            </div>

            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Interactive</h3>
                <span className="wf-docs-prop-default">default false</span>
              </div>
              <p className="wf-docs-lead">
                Adds subtle cursor eye-tracking on blocks, reactions on profiles, and tilt on doodles and bloom.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Alan Turing" variant="blocks" interactive />`} compact />
              <InteractivePreview />
            </div>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="avatar-group">
          <div className="wf-docs-section-header">
            <h2 id="avatar-group" className="wf-docs-section-title">AvatarGroup</h2>
            <p className="wf-docs-lead">
              Stack avatars with <code>max</code> and a clickable <code>+N</code> overflow list.
            </p>
          </div>
          <CodeBlock language="tsx" code={GROUP_SNIPPET} />
          <div className="wf-docs-preview wf-docs-preview-group">
            <AvatarGroup names={GROUP_NAMES} size={44} max={4} shape="circle" interactive embedStyles={false} />
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="subpaths">
          <div className="wf-docs-section-header">
            <h2 id="subpaths" className="wf-docs-section-title">Subpaths</h2>
            <p className="wf-docs-lead">
              Import a single pack to keep unused collections out of your bundle.
            </p>
          </div>

          <ul className="wf-docs-list">
            {SUBPATH_PACKS.map((p) => (
              <CopyImportRow
                key={p.id}
                copy={`import { ${p.comp} } from "@winkfold/avatars/${p.id}";`}
                meta={p.meta}
                sponsor={packSponsors[p.id]}
                sponsorHref={`/sponsor/checkout/${p.id}`}
                sponsorLabel={p.label}
              >
                <span className="wf-docs-row-main">
                  <Avatar avatar={p.avatar} size={28} motion="hover" embedStyles={false} />
                  <span className="wf-docs-row-text">
                    <span className="wf-docs-row-name">
                      <span className="wf-docs-row-prefix">@winkfold/avatars/</span>{p.id}
                    </span>
                    <span className="wf-docs-row-desc">
                      <code>{p.comp}</code> · {p.desc}
                    </span>
                  </span>
                </span>
              </CopyImportRow>
            ))}

            <CopyImportRow
              copy={`import Avatar, { BlocksAvatar } from "@winkfold/avatars/server";`}
              meta="0 KB client"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="blocks/zen-bliss" size={28} shape="squircle" motion="off" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>server
                  </span>
                  <span className="wf-docs-row-desc">
                    React Server Components · zero client JS
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import "@winkfold/avatars/web/register";`}
              meta="web component"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="profiles/round-frames" size={28} shape="circle" motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>web
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>&lt;winkfold-avatar&gt;</code> &amp; <code>mountAvatar</code>
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import "@winkfold/avatars/styles.css";`}
              meta="strict CSP"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="doodles/sparkling" size={28} shape="circle" motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>styles.css
                  </span>
                  <span className="wf-docs-row-desc">
                    Shared animation CSS · pair with <code>embedStyles={"{false}"}</code>
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import { renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet } from "@winkfold/avatars/core";`}
              meta="no react"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="doodles/winking" size={28} shape="circle" motion="off" embedStyles={false} />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>core
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>renderAvatarSvg</code>, <code>renderAvatarDataUri</code> &amp; <code>buildAvatarStylesheet</code>
                  </span>
                </span>
              </span>
            </CopyImportRow>
          </ul>
        </section>

        <section className="wf-docs-section" aria-labelledby="server-api">
          <div className="wf-docs-section-header">
            <h2 id="server-api" className="wf-docs-section-title">URL API &amp; Core</h2>
            <p className="wf-docs-lead">
              Embed via <code>/api/avatar</code> (add <code>&amp;format=png</code> for emails and OG cards) or generate SVG strings outside React.
            </p>
          </div>
          <UrlApiExample />
          <CodeBlock language="ts" code={CORE_SNIPPET} />
        </section>
      </div>
      <GardenIllustration source="/react-wildflowers.svg" viewBox="0 -10 600 161" plants={WILDFLOWERS} />
    </main>
  );
}
