import type { Metadata } from "next";
import type { ReactNode } from "react";
import Avatar from "@winkfold/avatars/server";
import "@/app/avatar-base.css";
import CodeBlock from "@/components/server-code-block";
import DeferredAvatarStyles from "@/components/deferred-avatar-styles";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import LavenderField from "@/components/lavender-field";
import LinkArrow from "@/components/link-arrow";
import { packageName } from "@/lib/avatar-package";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, FLUTTER_PORT, SITE_URL } from "@/lib/site";
import "../article.css";
import "./flutter.css";

const PAGE_PATH = "/docs/flutter";
const PAGE_TITLE = "Winkfold for Flutter & Dart";
const PAGE_DESCRIPTION = `Use Winkfold avatars in Flutter and Dart with the community-maintained ${FLUTTER_PORT.name} package on pub.dev. Same names give the same avatars as ${packageName}.`;

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  type: "article",
  keywords: ["flutter avatars", "dart avatars", "flutter svg avatar", "deterministic avatars flutter", "winkfold flutter"],
});

const TEAM = [
  { name: "Maria Mitchell", role: "Design" },
  { name: "Ada Lovelace", role: "Engineering" },
  { name: "Alan Turing", role: "Research" },
  { name: "Grace Hopper", role: "Platform" },
  { name: "Katherine Johnson", role: "Data" },
] as const;

const PARITY_NAMES = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Hedy Lamarr"] as const;

const INSTALL_SNIPPET = `flutter pub add ${FLUTTER_PORT.name}`;

const SCREEN_SNIPPET = `import 'package:flutter/material.dart';
import 'package:winkfold/winkfold_flutter.dart';

class TeamList extends StatelessWidget {
  const TeamList({super.key, required this.team});

  final List<Member> team;

  @override
  Widget build(BuildContext context) {
    return ListView(
      children: [
        for (final member in team)
          ListTile(
            leading: WinkfoldAvatar(
              AvatarOptions(name: member.name, shape: 'circle', size: 40),
            ),
            title: Text(member.name),
            subtitle: Text(member.role),
          ),
      ],
    );
  }
}`;

const OPTIONS_SNIPPET = `// Pin a character, palette and shape. interactive adds a pop on hover and tap.
const WinkfoldAvatar(
  AvatarOptions(
    avatar: 'blocks/bright-eyed',
    colors: 'vivid',
    shape: 'squircle',
    size: 64,
    interactive: true,
  ),
);`;

const CORE_SNIPPET = `// Pure Dart, no Flutter import: servers, CLIs and tests.
import 'package:winkfold/winkfold.dart';

final svg = renderAvatarSvg(
  AvatarOptions(name: 'Ada', variant: 'petals', colors: 'sunny'),
);
final uri = renderAvatarDataUri(AvatarOptions(name: 'Ada'));

// Fruits is a separate pool. Draw it with flutter_svg's SvgPicture.string.
final fruit = renderFruitsSvg(
  const AvatarOptions(avatar: 'fruits/kiwi', shape: 'squircle'),
);`;

const DIFFERENCES = [
  {
    feature: "Same name, same avatar",
    web: "Yes",
    flutter: `Yes. ${FLUTTER_PORT.name} ${FLUTTER_PORT.version} renders the same SVG as ${packageName} ${FLUTTER_PORT.upstreamVersion} for all ${FLUTTER_PORT.goldenVectors} of its test vectors.`,
  },
  {
    feature: "Idle motion, eye-tracking & reactions",
    web: "Yes",
    flutter: "No. flutter_svg draws a still picture and ignores the animation CSS. interactive: true adds a scale pop on hover and tap.",
  },
  {
    feature: "Seasons",
    web: "season prop",
    flutter: "Not supported",
  },
  {
    feature: "Film grain on Bloom & Planets",
    web: "Yes",
    flutter: "flutter_svg skips the noise filter behind the grain, so these two packs can look slightly flatter.",
  },
  {
    feature: "Fruits",
    web: "FruitsAvatar",
    flutter: "renderFruitsSvg, drawn with SvgPicture.string",
  },
] as const;

const PAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Docs", path: "/docs" },
      { name: "Flutter", path: PAGE_PATH },
    ]),
    {
      "@type": "TechArticle",
      "@id": `${SITE_URL}${PAGE_PATH}#article`,
      headline: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      url: `${SITE_URL}${PAGE_PATH}`,
      image: `${SITE_URL}/opengraph-image.png`,
      inLanguage: "en-US",
      author: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#software` },
    },
  ],
};

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="wf-docs-link">{children}</a>;
}

function PhonePreview() {
  return (
    <figure className="wf-flutter-stage">
      <div className="wf-flutter-phone" role="img" aria-label="A Flutter team list with five Winkfold avatars, one per teammate">
        <div className="wf-flutter-status" aria-hidden="true">
          <span>9:41</span>
          <span className="wf-flutter-status-icons"><i /><i /><i /></span>
        </div>
        <div className="wf-flutter-appbar" aria-hidden="true">Team</div>
        <ul className="wf-flutter-list" aria-hidden="true">
          {TEAM.map((member) => (
            <li key={member.name} className="wf-flutter-tile">
              <Avatar name={member.name} shape="circle" size={40} motion="off" embedStyles={false} />
              <span className="wf-flutter-tile-text">
                <span className="wf-flutter-tile-title">{member.name}</span>
                <span className="wf-flutter-tile-subtitle">{member.role}</span>
              </span>
            </li>
          ))}
        </ul>
        <span className="wf-flutter-fab" aria-hidden="true">+</span>
      </div>
      <figcaption className="wf-docs-caption">The code below, as flutter_svg draws it</figcaption>
    </figure>
  );
}

export default function FlutterDocsPage() {
  return (
    <main className="wf-docs">
      <JsonLd data={PAGE_JSON_LD} />
      <DeferredAvatarStyles />

      <IntentLink href="/docs" className="wf-docs-breadcrumb">
        <LinkArrow direction="left" /> Docs
      </IntentLink>

      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Winkfold for Flutter</h1>
          <div className="wf-docs-subtitle-row">
            <code>{FLUTTER_PORT.name}</code>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>pub.dev</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>community port</span>
          </div>
        </div>
        <p className="wf-docs-summary">
          <ExternalLink href={FLUTTER_PORT.maintainerUrl}>{FLUTTER_PORT.maintainer}</ExternalLink> ported {packageName} to Dart and maintains it on{" "}
          <ExternalLink href={FLUTTER_PORT.pubUrl}>pub.dev</ExternalLink>. Pass the same name and you get the same avatar as on the web.
          It is a community project, so report Flutter issues on{" "}
          <ExternalLink href={FLUTTER_PORT.issuesUrl}>its own tracker</ExternalLink>.
        </p>
      </header>

      <div className="wf-docs-sections">
        <section className="wf-docs-section" aria-labelledby="preview">
          <div className="wf-docs-section-header">
            <h2 id="preview" className="wf-docs-section-title">A team list in Flutter</h2>
            <p className="wf-docs-lead">
              <code>WinkfoldAvatar</code> is a regular widget, so it fits a <code>ListTile</code> leading slot or anywhere else a widget goes.
            </p>
          </div>
          <PhonePreview />
          <CodeBlock language="dart" code={SCREEN_SNIPPET} />
        </section>

        <section className="wf-docs-section" aria-labelledby="installation">
          <h2 id="installation" className="wf-docs-section-title">Installation</h2>
          <CodeBlock language="bash" code={INSTALL_SNIPPET} />
          <p className="wf-docs-lead">
            Needs Flutter 3.22 or later. The only dependency is <ExternalLink href="https://pub.dev/packages/flutter_svg">flutter_svg</ExternalLink>.
          </p>
        </section>

        <section className="wf-docs-section" aria-labelledby="usage">
          <div className="wf-docs-section-header">
            <h2 id="usage" className="wf-docs-section-title">Usage</h2>
            <p className="wf-docs-lead">
              <code>AvatarOptions</code> takes the same options as the React props: <code>name</code>, <code>variant</code>, <code>avatar</code>, <code>colors</code>, <code>shape</code>, <code>size</code> and <code>reaction</code>.
            </p>
          </div>
          <CodeBlock language="dart" code={OPTIONS_SNIPPET} />
          <CodeBlock language="dart" code={CORE_SNIPPET} />
        </section>

        <section className="wf-docs-section" aria-labelledby="differences">
          <div className="wf-docs-section-header">
            <h2 id="differences" className="wf-docs-section-title">What looks different in Flutter</h2>
            <p className="wf-docs-lead">The artwork matches. Motion does not, because flutter_svg has no CSS engine. Hover the top row to compare.</p>
          </div>
          <InteractiveAvatarZone>
            <div className="wf-flutter-compare">
              <span className="wf-docs-caption">Web</span>
              <div className="wf-flutter-compare-row">
                {PARITY_NAMES.map((name) => (
                  <Avatar
                    key={name}
                    name={name}
                    shape="squircle"
                    size={52}
                    embedStyles={false}
                    data-wf-interactive="true"
                    role="button"
                    tabIndex={0}
                    aria-hidden={undefined}
                    aria-label={`${name} avatar on the web`}
                  />
                ))}
              </div>
              <span className="wf-docs-caption">Flutter</span>
              <div className="wf-flutter-compare-row">
                {PARITY_NAMES.map((name) => (
                  <Avatar key={name} name={name} shape="squircle" size={52} motion="off" embedStyles={false} />
                ))}
              </div>
            </div>
          </InteractiveAvatarZone>
          <div className="wf-flutter-table-wrap">
            <table className="wf-docs-feature-table">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Web</th>
                  <th scope="col">Flutter</th>
                </tr>
              </thead>
              <tbody>
                {DIFFERENCES.map((row) => (
                  <tr key={row.feature}>
                    <th scope="row">{row.feature}</th>
                    <td>{row.web}</td>
                    <td>{row.flutter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wf-docs-section" aria-labelledby="links">
          <h2 id="links" className="wf-docs-section-title">Links</h2>
          <ul className="wf-flutter-links">
            <li><ExternalLink href={FLUTTER_PORT.pubUrl}>{FLUTTER_PORT.name} on pub.dev</ExternalLink></li>
            <li><ExternalLink href={FLUTTER_PORT.repoUrl}>Source on GitHub</ExternalLink></li>
            <li><ExternalLink href={FLUTTER_PORT.exampleUrl}>Runnable example app</ExternalLink></li>
            <li><IntentLink href="/library" className="wf-docs-link">Browse every avatar in the Library</IntentLink></li>
          </ul>
        </section>
      </div>

      <LavenderField />
    </main>
  );
}
