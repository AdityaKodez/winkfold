import type { MetadataRoute } from "next";
import { PACKS } from "@/lib/avatar-packs";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/library` },
    ...PACKS.map((pack) => ({ url: `${SITE_URL}/library/${pack.id}` })),
    { url: `${SITE_URL}/docs` },
    { url: `${SITE_URL}/docs/boring-avatars-alternative` },
    { url: `${SITE_URL}/sponsor` },
  ];
}
