import type { MetadataRoute } from "next";
import { PACKS } from "@/lib/avatar-packs";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/library` },
    ...PACKS.map((pack) => ({ url: `${SITE_URL}/library/${pack.id}` })),
    { url: `${SITE_URL}/docs` },
    { url: `${SITE_URL}/docs/boring-avatars-alternative` },
    { url: `${SITE_URL}/docs/flutter` },
    { url: `${SITE_URL}/blog`, priority: 0.7 },
    ...BLOG_POSTS.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/sponsor` },
  ];
}
