import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import type { AvatarPack } from "@winkfold/avatars/core";
import { DocsToc, type DocsTocItem } from "@/components/docs-demos";
import GardenIllustration from "@/components/garden-illustration";
import LibraryShowcase, { type LibraryAvatarItem } from "@/components/library-showcase";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "@winkfold/avatars/styles.css";
import "../docs/docs.css";
import "./library.css";

export const revalidate = 300;
const LIBRARY_DESCRIPTION = `Browse all ${catalog.length} Winkfold SVG avatars across Doodles, Blocks, Profiles, Bloom, Stamps, and Pixels. Test names, compare shape adaptation, and download SVG packs as ZIP.`;

const LIBRARY_TITLE = `Free SVG Avatar Library (${catalog.length} Animated & Still Avatars)`;

export const metadata: Metadata = {
  title: LIBRARY_TITLE,
  description: LIBRARY_DESCRIPTION,
  alternates: { canonical: "/library" },
  openGraph: {
    type: "website",
    siteName: "Winkfold",
    url: "/library",
    title: `${LIBRARY_TITLE} · Winkfold`,
    description: LIBRARY_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${LIBRARY_TITLE} · Winkfold`,
    description: LIBRARY_DESCRIPTION,
  },
};

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "try-a-name", label: "Try a name" }, { id: "shapes", label: "Shapes" },
  { id: "doodles", label: "Doodles" }, { id: "blocks", label: "Blocks" },
  { id: "profiles", label: "Profiles" }, { id: "bloom", label: "Bloom" },
  { id: "stamps", label: "Stamps" }, { id: "pixels", label: "Pixels" },
];

const ITEMS_BY_PACK: Record<AvatarPack, LibraryAvatarItem[]> = { doodles: [], blocks: [], profiles: [], bloom: [], stamps: [], pixels: [] };
for (const e of catalog) {
  if (e.pack in ITEMS_BY_PACK) {
    const pack = e.pack as AvatarPack;
    ITEMS_BY_PACK[pack].push({ id: e.id, slug: e.id.split("/")[1] ?? e.id, pack, name: e.name });
  }
}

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
      <LibraryShowcase itemsByPack={ITEMS_BY_PACK} totalCount={catalog.length} toc={<DocsToc items={TOC_ITEMS} />} titleSponsor={titleSponsor} packSponsors={packSponsors} />
      <GardenIllustration source="/library-kitchen-garden.svg" viewBox="0 0 600 154" plants={CROPS} foreground="runners-and-snail" />
    </main>
  );
}
