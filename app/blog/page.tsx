import type { Metadata } from "next";
import IntentLink from "@/components/intent-link";
import JsonLd from "@/components/json-ld";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import "../docs/docs.css";

export const revalidate = 300;

const title = "Winkfold Blog";
const description = "Technical guides to choosing, rendering, and embedding avatars in React, Next.js, email, and on the web.";
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export const metadata: Metadata = buildPageMetadata({ title: "Blog", description, path: "/blog" });

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  ...buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
  ]),
};

export default function BlogIndexPage() {
  return (
    <main className="wf-docs">
      <JsonLd data={breadcrumbJsonLd} />
      <header className="wf-docs-intro">
        <h1 className="wf-docs-title">{title}</h1>
        <p className="wf-docs-summary">{description}</p>
      </header>
      <div className="wf-docs-sections">
        {BLOG_POSTS.map((post) => (
          <article className="wf-docs-section" key={post.slug}>
            <div className="wf-docs-section-header">
              <h2 className="wf-docs-section-title">
                <IntentLink href={`/blog/${post.slug}`} className="wf-docs-link">{post.title}</IntentLink>
              </h2>
              <div className="wf-docs-subtitle-row">
                <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
                <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
                <span>{post.readingTime}</span>
              </div>
            </div>
            <p className="wf-docs-lead">{post.description}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
