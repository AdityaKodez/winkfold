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
  "bloom/chuckle", "pixels/sprout", "doodles/heart-eyes", "blocks/cheeky-bleb", "profiles/yellow-bow",
  "pixels/beret", "doodles/sunglasses", "profiles/tabby-cat",
].map(face);
const openingSet = new Set(openingFaces);

const pieces = [
  "blocks/cheeky-bleb", "doodles/starry-grin", "profiles/flower-bob",
  "pixels/sprout", "blocks/zen-bliss", "bloom/wink", "profiles/yellow-bow",
  "blocks/ecstatic-pop", "doodles/beaming", "profiles/tabby-cat",
  "pixels/beret", "bloom/chuckle", "doodles/sparkling", "profiles/floppy-dog", "blocks/manic-glee",
  "doodles/sunglasses", "profiles/blue-boater", "pixels/noodle", "blocks/bright-eyed",
  "doodles/tongue-out", "profiles/round-frames", "doodles/winking",
  "blocks/wink-swagger",
].map(face);

const packs = ["doodles", "blocks", "profiles", "bloom", "pixels"].map((pack) => catalog.filter((a) => a.pack === pack));
const mixed = Array.from({ length: Math.max(...packs.map((p) => p.length)) }, (_, i) =>
  packs.flatMap((p) => (p[i] ? [p[i]] : []))
).flat();
const lineup = [...openingFaces, ...mixed.filter((a) => !openingSet.has(a))];

export default async function Home() {
  const { titleSponsor } = await getLiveSponsors();
  return (
    <>
      <JsonLd data={HOME_JSON_LD} />
      <Hero faces={lineup} pieces={pieces} packageName={packageName} titleSponsor={titleSponsor} />
    </>
  );
}
