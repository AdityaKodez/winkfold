import type { Metadata } from "next";
import { SITE_NAME, SITE_URL, X_HANDLE } from "@/lib/site";

export const NOINDEX_ROBOTS_TAG = "noindex, nofollow";

export function withNoIndex(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", NOINDEX_ROBOTS_TAG);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function methodNotAllowed(): Response {
  return new Response(null, {
    status: 405,
    headers: {
      Allow: "POST",
      "X-Robots-Tag": NOINDEX_ROBOTS_TAG,
    },
  });
}

export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "Winkfold’s yellow winking W and white wordmark on a black background patterned with dark gray stamp faces.",
  type: "image/png",
} as const;

export interface PageMetadataOptions {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly keywords?: readonly string[];
  readonly type?: "website" | "article";
  readonly robots?: Metadata["robots"];
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  type = "website",
  robots,
}: PageMetadataOptions): Metadata {
  const fullTitle = `${title} · ${SITE_NAME}`;
  return {
    title,
    description,
    ...(keywords ? { keywords: [...keywords] } : {}),
    ...(robots ? { robots } : {}),
    alternates: { canonical: path },
    openGraph: {
      type,
      locale: "en_US",
      siteName: SITE_NAME,
      url: path,
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      creator: X_HANDLE,
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export interface BreadcrumbItem {
  readonly name: string;
  readonly path: string;
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}
