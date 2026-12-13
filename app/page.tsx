import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import Hero from "@/components/hero";
import JsonLd from "@/components/json-ld";
import { packageName } from "@/lib/avatar-package";
import { SITE_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";

export const revalidate = 300;
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "Winkfold",
      url: SITE_URL,
      description: `${catalog.length} handcrafted, animated, interactive, deterministic SVG avatars for React, RSC, Web Components, and the web.`,
    },
    {
      "@type": "SoftwareApplication",
      name: "Winkfold (@winkfold/avatars)",
      alternateName: "@winkfold/avatars",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      url: SITE_URL,
      license: "https://opensource.org/licenses/MIT",
      codeRepository: "https://github.com/adityakodez/winkfold",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@type": "Person", name: "Aditya", url: "https://github.com/adityakodez" },
    },
  ],
};

const byId = new Map(catalog.map((face) => [face.id, face]));
const face = (id: string) => {
  const asset = byId.get(id);
  if (!asset) throw new Error(`Unknown hero avatar: ${id}`);
  return asset;
};

const openingFaces = [
  "doodles/winking", "blocks/bright-eyed", "profiles/blue-boater",
  "bloom/chuckle", "stamps/wink", "pixels/beret", "doodles/heart-eyes", "blocks/cheeky-bleb", "profiles/yellow-bow",
  "pixels/headphones", "doodles/sunglasses", "profiles/tabby-cat",
].map(face);
const openingSet = new Set(openingFaces);

const pieces = [
  "blocks/cheeky-bleb", "doodles/starry-grin", "profiles/flower-bob",
  "stamps/wink", "bloom/wink", "profiles/yellow-bow",
  "blocks/ecstatic-pop", "doodles/beaming", "profiles/tabby-cat",
  "bloom/chuckle", "doodles/sparkling", "profiles/floppy-dog", "stamps/beaming",
  "doodles/sunglasses", "profiles/blue-boater", "pixels/beret",
  "stamps/shades", "profiles/round-frames", "pixels/headphones",
  "blocks/wink-swagger",
].map(face);

const packs = ["doodles", "blocks", "profiles", "bloom", "stamps", "pixels"].map((pack) => catalog.filter((a) => a.pack === pack));
const mixed = Array.from({ length: Math.max(...packs.map((p) => p.length)) }, (_, i) =>
  packs.flatMap((p) => (p[i] ? [p[i]] : []))
).flat();
const lineup = [...openingFaces, ...mixed.filter((a) => !openingSet.has(a))];
// Each piece is already in the lineup. Send each name and asset identifier once.
const faces = lineup.map(({ pack, slug, name }) => [pack, slug, name] as const);
const pieceIndices = pieces.map((piece) => {
  const index = lineup.indexOf(piece);
  if (index === -1) throw new Error(`Missing hero piece in lineup: ${piece.id}`);
  return index;
});

export default async function Home() {
  const { titleSponsor } = await getLiveSponsors();
  return (
    <>
      <JsonLd data={HOME_JSON_LD} />
      <Hero lineup={faces} pieceIndices={pieceIndices} packageName={packageName} titleSponsor={titleSponsor} />
    </>
  );
}
