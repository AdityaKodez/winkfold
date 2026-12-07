import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import type { AvatarPack } from "@winkfold/avatars/core";
import GardenIllustration from "@/components/garden-illustration";
import LibraryShowcase, {
  type LibraryAvatarItem,
} from "@/components/library-showcase";
import { DocsToc, type DocsTocItem } from "@/components/docs-demos";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "../docs/docs.css";
import "./library.css";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Library · Winkfold",
  description:
    "Browse all 80 Winkfold SVG avatars across Doodles, Blocks, Profiles, and Bloom. Test names, compare shape adaptation, and download SVG packs as ZIP.",
};

const TOC_ITEMS: readonly DocsTocItem[] = [
  { id: "try-a-name", label: "Try a name" },
  { id: "shapes", label: "Shapes" },
  { id: "doodles", label: "Doodles" },
  { id: "blocks", label: "Blocks" },
  { id: "profiles", label: "Profiles" },
  { id: "bloom", label: "Bloom" },
];

function isAvatarPack(value: string): value is AvatarPack {
  return (
    value === "doodles" ||
    value === "blocks" ||
    value === "profiles" ||
    value === "bloom"
  );
}

function buildItemsByPack(): Record<AvatarPack, readonly LibraryAvatarItem[]> {
  const grouped: Record<AvatarPack, LibraryAvatarItem[]> = {
    doodles: [],
    blocks: [],
    profiles: [],
    bloom: [],
  };

  for (const entry of catalog) {
    if (!isAvatarPack(entry.pack)) continue;
    const slug = entry.id.split("/")[1] ?? entry.id;
    grouped[entry.pack].push({
      id: entry.id,
      slug,
      pack: entry.pack,
      name: entry.name,
    });
  }

  return grouped;
}

const ITEMS_BY_PACK = buildItemsByPack();

// Pointer targets and stem roots in the kitchen garden's viewBox.
const crops = [
  { id: "climbing-peas", x: 61, y: 62, rootX: 61 },
  { id: "pea-pods", x: 136, y: 91, rootX: 123 },
  { id: "alpine-strawberries", x: 232, y: 104, rootX: 220 },
  { id: "strawberry-runner", x: 316, y: 115, rootX: 295 },
  { id: "young-carrot", x: 410, y: 119, rootX: 420 },
  { id: "tall-carrot", x: 496, y: 81, rootX: 487 },
  { id: "little-carrot", x: 558, y: 122, rootX: 545 },
];

export default async function LibraryPage() {
  const { titleSponsor, packSponsors } = await getLiveSponsors();

  return (
    <main className="wf-docs wf-lib-page">
      <LibraryShowcase
        itemsByPack={ITEMS_BY_PACK}
        totalCount={catalog.length}
        toc={<DocsToc items={TOC_ITEMS} />}
        titleSponsor={titleSponsor}
        packSponsors={packSponsors}
      />
      <GardenIllustration
        source="/library-kitchen-garden.svg"
        viewBox="0 0 600 154"
        plants={crops}
        foreground="runners-and-snail"
      />
    </main>
  );
}
