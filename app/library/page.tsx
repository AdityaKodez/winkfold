import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import type { AvatarPack } from "@winkfold/avatars/art";
import JsonLd from "@/components/json-ld";
import LibraryShowcase from "@/components/library-showcase";
import LibrarySessionPage from "@/components/library-session-page";
import SignupFaces from "@/components/signup-faces";
import DeferredAvatarStyles from "@/components/deferred-avatar-styles";
import { PACKS, LIBRARY_PACKS } from "@/lib/avatar-packs";
import { getInitialLibrarySession } from "@/lib/library-session-server";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";
import "@/app/avatar-base.css";
import "./library.css";

const LIBRARY_TITLE = `SVG Avatar Library - ${catalog.length} Free Avatars`;
const LIBRARY_DESCRIPTION = `Browse all ${catalog.length} free animated and still Winkfold SVG avatars across ${PACKS.length} packs. Compare shapes and download ZIP packs.`;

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
const gridItems = catalog.map(({ id, slug, name, pack }, index) => ({ id, slug, name, pack: pack as AvatarPack, index }));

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
        itemListElement: LIBRARY_PACKS.map((pack, index) => ({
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

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const [{ titleSponsor, packSponsors }, session] = await Promise.all([
    getLiveSponsors(), getInitialLibrarySession(searchParams),
  ]);
  return (
    <LibrarySessionPage className="wf-docs wf-lib-page" {...session}>
      <JsonLd data={LIBRARY_JSON_LD} />
      <DeferredAvatarStyles />
      <LibraryShowcase
        titleSponsor={titleSponsor}
        packSponsors={packSponsors}
        gridItems={gridItems}
        initialDisplay={{ shape: session.initial.shape, palette: session.initial.palette }}
        signupFaces={<SignupFaces />}
      />
    </LibrarySessionPage>
  );
}
