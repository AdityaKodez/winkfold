import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import { DocsToc, type DocsTocItem } from "@/components/docs-demos";
import JsonLd from "@/components/json-ld";
import LibraryShowcase from "@/components/library-showcase";
import LibrarySessionPage from "@/components/library-session-page";
import { PACKS } from "@/lib/avatar-packs";
import { getInitialLibrarySession } from "@/lib/library-session-server";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "@winkfold/avatars/styles.css";
import "../docs/docs.css";
import "./library.css";

const LIBRARY_TITLE = `SVG Avatar Library — ${catalog.length} Free Avatars`;
const LIBRARY_DESCRIPTION = `Browse all ${catalog.length} free animated and still Winkfold SVG avatars across Doodles, Blocks, Profiles, Bloom, Stamps, and Pixels. Test names, compare shapes, and download ZIP packs.`;

export const metadata: Metadata = buildPageMetadata({
  title: LIBRARY_TITLE,
  description: LIBRARY_DESCRIPTION,
  path: "/library",
  keywords: [
    "free svg avatar library",
    "animated svg avatars",
    "deterministic user avatars",
    "download svg avatar pack zip",
    "react avatar library",
    "pixel art svg avatars",
  ],
});

const PACK_COUNTS = catalog.reduce<Record<string, number>>((acc, item) => {
  acc[item.pack] = (acc[item.pack] ?? 0) + 1;
  return acc;
}, {});

const LIBRARY_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Library", path: "/library" },
    ]),
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/library#webpage`,
      url: `${SITE_URL}/library`,
      name: `${LIBRARY_TITLE} · Winkfold`,
      description: LIBRARY_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: {
        "@type": "ItemList",
        name: "Winkfold SVG Avatar Packs",
        numberOfItems: PACKS.length,
        itemListElement: PACKS.map((pack, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${pack.label} (${PACK_COUNTS[pack.id] ?? 0} ${pack.unit})`,
          description: pack.shortSummary,
          url: `${SITE_URL}/library/${pack.id}`,
        })),
      },
    },
  ],
};

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "try-a-name", label: "Try a name" }, { id: "shapes", label: "Shapes" },
  { id: "doodles", label: "Doodles" }, { id: "blocks", label: "Blocks" },
  { id: "profiles", label: "Profiles" }, { id: "bloom", label: "Bloom" },
  { id: "stamps", label: "Stamps" }, { id: "pixels", label: "Pixels" },
];

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const [{ titleSponsor, packSponsors }, session] = await Promise.all([
    getLiveSponsors(), getInitialLibrarySession(searchParams),
  ]);
  return (
    <LibrarySessionPage className="wf-docs wf-lib-page" {...session}>
      <JsonLd data={LIBRARY_JSON_LD} />
      <LibraryShowcase toc={<DocsToc items={TOC_ITEMS} />} titleSponsor={titleSponsor} packSponsors={packSponsors} />
    </LibrarySessionPage>
  );
}
