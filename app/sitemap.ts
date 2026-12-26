import type { MetadataRoute } from "next";
import { PACKS } from "@/lib/avatar-packs";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { LAST_CONTENT_UPDATE, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, lastModified: LAST_CONTENT_UPDATE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/library`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: "weekly", priority: 0.9 },
    ...PACKS.map((pack) => ({
      url: `${SITE_URL}/library/${pack.id}`,
      lastModified: LAST_CONTENT_UPDATE,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
    { url: `${SITE_URL}/docs`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/docs/boring-avatars-alternative`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE_URL}/blog`, priority: 0.7 },
    ...BLOG_POSTS.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/sponsor`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: "weekly", priority: 0.7 },
  ];
}
