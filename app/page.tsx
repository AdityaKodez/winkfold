import type { Metadata } from "next";
import catalog from "@winkfold/avatars/catalog";
import { PACKS } from "@/lib/avatar-packs";
import Hero from "@/components/hero";
import JsonLd from "@/components/json-ld";
import { packageName, packageVersion } from "@/lib/avatar-package";
import { animatedBundle, stillBundle } from "@/lib/field-art";
import { defaultHeroSlug, heroLineup } from "@/lib/hero-lineup";
import { AUTHOR_NAME, AUTHOR_URL, GITHUB_URL, NPM_URL, SITE_NAME, SITE_URL, X_URL } from "@/lib/site";
import { getLiveSponsors } from "@/lib/sponsor-store";

export const revalidate = 300;
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#author`,
      name: AUTHOR_NAME,
      url: AUTHOR_URL,
      sameAs: [AUTHOR_URL, X_URL],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: `${catalog.length} handcrafted, animated, interactive, deterministic SVG avatars for React, RSC, Web Components, and the web.`,
      inLanguage: "en-US",
      publisher: { "@id": `${SITE_URL}/#author` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: `${SITE_NAME} (${packageName})`,
      alternateName: packageName,
      softwareVersion: packageVersion,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      url: SITE_URL,
      image: `${SITE_URL}/opengraph-image.png`,
      downloadUrl: NPM_URL,
      license: "https://opensource.org/licenses/MIT",
      sameAs: [GITHUB_URL, NPM_URL],
      featureList: [
        `${catalog.length} handcrafted animated SVG avatars across ${PACKS.length} packs`,
        "Drop-in replacement for boring-avatars",
        "Zero runtime dependencies and MIT licensed",
        "React Server Components with 0 KB client JS",
        "Strict CSP support and custom Web Components",
        "Free hosted SVG and PNG Avatar URL API",
      ],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@id": `${SITE_URL}/#author` },
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${SITE_URL}/#source`,
      name: packageName,
      codeRepository: GITHUB_URL,
      programmingLanguage: ["TypeScript", "JavaScript", "React", "SVG"],
      runtimePlatform: "Web, Node.js, React 18+, Next.js App Router",
      license: "https://opensource.org/licenses/MIT",
      version: packageVersion,
      author: { "@id": `${SITE_URL}/#author` },
    },
  ],
};

const { lineup, pieces }: { lineup: typeof catalog; pieces: typeof catalog } = heroLineup(catalog);
// Most slugs follow the display name. Send an explicit slug only for exceptions.
const faces = lineup.map(({ pack, slug, name }) =>
  slug === defaultHeroSlug(name) ? [pack, name] as const : [pack, name, slug] as const
);
const pieceIndices = pieces.map((piece) => {
  const index = lineup.indexOf(piece);
  if (index === -1) throw new Error(`Missing hero piece in lineup: ${piece.id}`);
  return index;
});

export default async function Home() {
  const { titleSponsor } = await getLiveSponsors();
  return (
    <>
      {/* Without a head start these lose to the opening drop, which then requests every face separately. */}
      <link rel="preload" as="fetch" href={stillBundle} crossOrigin="anonymous" fetchPriority="low" media="(prefers-reduced-motion: no-preference)" />
      <link rel="preload" as="fetch" href={animatedBundle} crossOrigin="anonymous" fetchPriority="low" media="(prefers-reduced-motion: no-preference) and (min-width: 681px)" />
      <JsonLd data={HOME_JSON_LD} />
      <Hero lineup={faces} pieceIndices={pieceIndices} packageName={packageName} titleSponsor={titleSponsor} />
    </>
  );
}
