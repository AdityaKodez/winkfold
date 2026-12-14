import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import { DocsToc, type DocsTocItem } from "@/components/docs-demos";
import GardenIllustration from "@/components/garden-illustration";
import JsonLd from "@/components/json-ld";
import LibraryShowcase from "@/components/library-showcase";
import { PACKS } from "@/lib/avatar-packs";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "@winkfold/avatars/styles.css";
import "../docs/docs.css";
import "./library.css";

export const revalidate = 300;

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

const CROPS = [
  { id: "climbing-peas", x: 61, y: 62, rootX: 61 }, { id: "pea-pods", x: 136, y: 91, rootX: 123 },
  { id: "alpine-strawberries", x: 232, y: 104, rootX: 220 }, { id: "strawberry-runner", x: 316, y: 115, rootX: 295 },
  { id: "young-carrot", x: 410, y: 119, rootX: 420 }, { id: "tall-carrot", x: 496, y: 81, rootX: 487 },
  { id: "little-carrot", x: 558, y: 122, rootX: 545 },
];

export default async function LibraryPage() {
  const { titleSponsor, packSponsors } = await getLiveSponsors();
  return (
    <main className="wf-docs wf-lib-page">
      <JsonLd data={LIBRARY_JSON_LD} />
      <LibraryShowcase toc={<DocsToc items={TOC_ITEMS} />} titleSponsor={titleSponsor} packSponsors={packSponsors} />
      <GardenIllustration source="/library-kitchen-garden.svg" viewBox="0 0 600 154" plants={CROPS} foreground="runners-and-snail" />
    </main>
  );
}
