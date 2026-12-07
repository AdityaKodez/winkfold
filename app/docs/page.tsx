import type { Metadata } from "next";
import Avatar, { AvatarGroup } from "@winkfold/avatars";
import { PALETTES } from "@winkfold/avatars/core";
import catalog from "@winkfold/avatars/catalog";
import CodeBlock from "@/components/code-block";
import DocsWildflowers from "@/components/docs-wildflowers";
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

const SIZES = [24, 32, 40, 56, 80] as const;

const PALETTE_PREVIEWS = ["vivid", "editorial", "ocean", "mono"] as const;

const SHAPES = ["auto", "circle", "squircle", "square"] as const;

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "installation", label: "Installation" },
  { id: "usage", label: "Usage" },
  { id: "props", label: "Props" },
  { id: "avatar-group", label: "AvatarGroup" },
  { id: "subpaths", label: "Subpaths" },
  { id: "server-api", label: "URL API" },
];

export default async function DocsPage() {
  const { titleSponsor, packSponsors } = await getLiveSponsors();
  return (
    <main className="wf-docs">
      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Docs</h1>
          <div className="wf-docs-subtitle-row">
            <code>@winkfold/avatars</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">
              ·
            </span>
            <span>{catalog.length} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">
              ·
            </span>
            <span>zero deps</span>
          </div>
        </div>

        <p className="wf-docs-summary">
          Animated inline SVG avatars for React with deterministic palettes,
          cursor eye-tracking, and SSR support. Install from{" "}
          <a
            href={`https://www.npmjs.com/package/${packageName}`}
            target="_blank"
            rel="noreferrer"
            className="wf-docs-link"
          >
            npm
          </a>
          , download the{" "}
          <a href={packageDownload} download className="wf-docs-link">
            tarball
          </a>
          , or hit{" "}
          <a
            href="/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=96"
            className="wf-docs-link"
          >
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
        <DocsToc items={TOC_ITEMS} />

        {/* Try a name */}
        <section className="wf-docs-section" aria-label="Try a name">
          <NamePlayground />
        </section>

        {/* Installation */}
        <section className="wf-docs-section" aria-labelledby="installation">
          <h2 id="installation" className="wf-docs-section-title">
            Installation
          </h2>
          <CodeBlock language="bash" code={`npm install ${packageName}`} />
        </section>

        {/* Usage */}
        <section className="wf-docs-section" aria-labelledby="usage">
          <div className="wf-docs-section-header">
            <h2 id="usage" className="wf-docs-section-title">
              Usage
            </h2>
            <p className="wf-docs-lead">
              Pass any name, email, or user ID. Drop-in compatible with{" "}
              <code>boring-avatars</code>.
            </p>
          </div>
          <CodeBlock language="tsx" code={USAGE_SNIPPET} />
          <div className="wf-docs-preview">
            <Avatar name="Maria Mitchell" variant="blocks" size={56} interactive title />
          </div>
        </section>

        {/* Props */}
        <section className="wf-docs-section" aria-labelledby="props">
          <h2 id="props" className="wf-docs-section-title">
            Props
          </h2>

          <div className="wf-docs-props">
            {/* Name */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Name</h3>
              </div>
              <p className="wf-docs-lead">
                Used to deterministically pick the avatar. Can be a username, email,
                or any string.
              </p>
              <CodeBlock language="tsx" code={`<Avatar name="Maria Mitchell" />`} compact />
              <div className="wf-docs-preview">
                <Avatar name="Maria Mitchell" size={52} title />
              </div>
            </div>

            {/* Variant */}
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
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Alice Paul" variant="blocks" />`}
                compact
              />
              <div className="wf-docs-preview-row">
                <div className="wf-docs-preview-item">
                  <Avatar name="Alice Paul" variant="doodles" size={52} motion="hover" />
                  <span className="wf-docs-caption">doodles</span>
                </div>
                <div className="wf-docs-preview-item">
                  <Avatar name="Alice Paul" variant="blocks" size={52} motion="hover" />
                  <span className="wf-docs-caption">blocks</span>
                </div>
                <div className="wf-docs-preview-item">
                  <Avatar name="Alice Paul" variant="profiles" size={52} motion="hover" />
                  <span className="wf-docs-caption">profiles</span>
                </div>
                <div className="wf-docs-preview-item">
                  <Avatar name="Alice Paul" variant="bloom" size={52} motion="hover" />
                  <span className="wf-docs-caption">bloom</span>
                </div>
              </div>
            </div>

            {/* Size */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Size</h3>
                <span className="wf-docs-prop-default">default 40</span>
              </div>
              <p className="wf-docs-lead">
                Sets the rendered pixel size of the avatar. Defaults to <code>40</code>.
              </p>
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Mary Edwards" size={80} />`}
                compact
              />
              <div className="wf-docs-preview-row wf-docs-preview-row-baseline">
                {SIZES.map((size) => (
                  <div key={size} className="wf-docs-preview-item">
                    <Avatar name="Mary Edwards" size={size} title={`Mary Edwards (${size}px)`} />
                    <span
                      className="wf-docs-caption"
                      data-active={size === 40 ? "true" : undefined}
                    >
                      {size}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Shape */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Shape</h3>
                <span className="wf-docs-prop-default">default &quot;auto&quot;</span>
              </div>
              <p className="wf-docs-lead">
                Clips the avatar to <code>circle</code>, <code>squircle</code>,{" "}
                <code>square</code>, or <code>auto</code> (native silhouette).
              </p>
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Ada Lovelace" shape="circle" />`}
                compact
              />
              <div className="wf-docs-preview-row">
                {SHAPES.map((shape) => (
                  <div key={shape} className="wf-docs-preview-item">
                    <Avatar avatar="doodles/winking" size={52} shape={shape} />
                    <span className="wf-docs-caption">{shape}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Colors */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Colors</h3>
              </div>
              <p className="wf-docs-lead">
                Pass a preset from <code>PALETTES</code> or any array of hex colors to
                recolor avatars deterministically.
              </p>
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Ada Lovelace" colors={PALETTES.vivid} shape="circle" />`}
                compact
              />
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
                      title={`Ada Lovelace (${palette})`}
                    />
                    <span className="wf-docs-caption">{palette}</span>
                    <span className="wf-docs-swatches" aria-hidden="true">
                      {PALETTES[palette].slice(0, 5).map((hex) => (
                        <span
                          key={hex}
                          className="wf-docs-swatch"
                          style={{ background: hex }}
                        />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Motion */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Motion</h3>
                <span className="wf-docs-prop-default">default &quot;auto&quot;</span>
              </div>
              <p className="wf-docs-lead">
                Controls SVG animation: <code>auto</code>, <code>hover</code>,{" "}
                <code>always</code>, or <code>off</code>.
              </p>
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Katherine Johnson" variant="doodles" motion="hover" />`}
                compact
              />
              <div className="wf-docs-preview-row">
                <div className="wf-docs-preview-item">
                  <Avatar avatar="doodles/heart-eyes" size={56} motion="hover" title="Heart Eyes" />
                  <span className="wf-docs-caption">hover to play</span>
                </div>
              </div>
            </div>

            {/* Interactive */}
            <div className="wf-docs-prop">
              <div className="wf-docs-prop-head">
                <h3 className="wf-docs-prop-title">Interactive</h3>
                <span className="wf-docs-prop-default">default false</span>
              </div>
              <p className="wf-docs-lead">
                Adds subtle cursor eye-tracking on blocks, reactions on profiles, and
                tilt on doodles and bloom.
              </p>
              <CodeBlock
                language="tsx"
                code={`<Avatar name="Alan Turing" variant="blocks" interactive />`}
                compact
              />
              <InteractivePreview />
            </div>
          </div>
        </section>

        {/* AvatarGroup */}
        <section className="wf-docs-section" aria-labelledby="avatar-group">
          <div className="wf-docs-section-header">
            <h2 id="avatar-group" className="wf-docs-section-title">
              AvatarGroup
            </h2>
            <p className="wf-docs-lead">
              Stack avatars with <code>max</code> and a clickable <code>+N</code>{" "}
              overflow list.
            </p>
          </div>
          <CodeBlock language="tsx" code={GROUP_SNIPPET} />
          <div className="wf-docs-preview wf-docs-preview-group">
            <AvatarGroup
              names={GROUP_NAMES}
              size={44}
              max={4}
              shape="circle"
              interactive
            />
          </div>
        </section>

        {/* Subpaths */}
        <section className="wf-docs-section" aria-labelledby="subpaths">
          <div className="wf-docs-section-header">
            <h2 id="subpaths" className="wf-docs-section-title">
              Subpaths
            </h2>
            <p className="wf-docs-lead">
              Import a single pack to keep unused collections out of your bundle.
            </p>
          </div>

          <ul className="wf-docs-list">
            <CopyImportRow
              copy={`import { BlocksAvatar } from "@winkfold/avatars/blocks";`}
              meta="~14 KB gz"
              sponsor={packSponsors.blocks}
              sponsorHref="/sponsor/checkout/blocks"
              sponsorLabel="Blocks"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="blocks/cheeky-bleb" size={28} motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>blocks
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>BlocksAvatar</code> · 20 blocks
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import { ProfilesAvatar } from "@winkfold/avatars/profiles";`}
              meta="~30 KB gz"
              sponsor={packSponsors.profiles}
              sponsorHref="/sponsor/checkout/profiles"
              sponsorLabel="Profiles"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="profiles/tabby-cat" size={28} motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>profiles
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>ProfilesAvatar</code> · 32 portraits
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import { DoodlesAvatar } from "@winkfold/avatars/doodles";`}
              meta="~34 KB gz"
              sponsor={packSponsors.doodles}
              sponsorHref="/sponsor/checkout/doodles"
              sponsorLabel="Doodles"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="doodles/starry-grin" size={28} motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>doodles
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>DoodlesAvatar</code> · 20 faces
                  </span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import { BloomAvatar } from "@winkfold/avatars/bloom";`}
              meta="fixed palettes"
              sponsor={packSponsors.bloom}
              sponsorHref="/sponsor/checkout/bloom"
              sponsorLabel="Bloom"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="bloom/chuckle" size={28} motion="hover" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>bloom
                  </span>
                  <span className="wf-docs-row-desc"><code>BloomAvatar</code> · 8 gradient faces</span>
                </span>
              </span>
            </CopyImportRow>

            <CopyImportRow
              copy={`import { renderAvatarSvg, renderAvatarDataUri } from "@winkfold/avatars/core";`}
              meta="no react"
            >
              <span className="wf-docs-row-main">
                <Avatar avatar="doodles/winking" size={28} shape="circle" motion="off" />
                <span className="wf-docs-row-text">
                  <span className="wf-docs-row-name">
                    <span className="wf-docs-row-prefix">@winkfold/avatars/</span>core
                  </span>
                  <span className="wf-docs-row-desc">
                    <code>renderAvatarSvg</code> &amp; <code>renderAvatarDataUri</code>
                  </span>
                </span>
              </span>
            </CopyImportRow>
          </ul>
        </section>

        {/* URL API & Core */}
        <section className="wf-docs-section" aria-labelledby="server-api">
          <div className="wf-docs-section-header">
            <h2 id="server-api" className="wf-docs-section-title">
              URL API &amp; Core
            </h2>
            <p className="wf-docs-lead">
              Embed via <code>/api/avatar</code> or generate SVG strings outside React.
            </p>
          </div>
          <UrlApiExample />
          <CodeBlock language="ts" code={CORE_SNIPPET} />
        </section>
      </div>
      <DocsWildflowers />
    </main>
  );
}
