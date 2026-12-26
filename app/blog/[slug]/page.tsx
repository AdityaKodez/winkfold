import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@winkfold/avatars/server";
import "@/app/avatar-base.css";
import CodeBlock from "@/components/code-block";
import DeferredAvatarStyles from "@/components/deferred-avatar-styles";
import DocsFaq, { buildFaqJsonLd } from "@/components/docs-faq";
import IntentLink from "@/components/intent-link";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import JsonLd from "@/components/json-ld";
import LinkArrow from "@/components/link-arrow";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { BLOG_POSTS, findBlogPost, type BlogPost } from "@/lib/blog-posts";
import { buildBreadcrumbJsonLd, buildPageMetadata, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, SITE_URL } from "@/lib/site";
import "../../docs/docs.css";

export const revalidate = 300;

type BlogPageProps = { params: Promise<{ slug: string }> };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export function generateStaticParams() {
  return BLOG_POSTS.map(({ slug }) => ({ slug }));
}

async function getPost({ params }: BlogPageProps) {
  const post = findBlogPost((await params).slug);
  if (!post) notFound();
  return post;
}

export async function generateMetadata(props: BlogPageProps): Promise<Metadata> {
  const { title, description, slug, keywords, publishedAt, updatedAt } = await getPost(props);
  const base = buildPageMetadata({ title, description, path: `/blog/${slug}`, keywords, type: "article" });
  return {
    ...base,
    openGraph: { ...base.openGraph, type: "article", publishedTime: publishedAt, modifiedTime: updatedAt },
  };
}

function buildPostJsonLd(post: BlogPost) {
  const path = `/blog/${post.slug}`;
  const url = SITE_URL + path;
  const author = { "@type": "Person", "@id": `${SITE_URL}/#author`, name: AUTHOR_NAME, url: AUTHOR_URL };
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: post.title, path },
      ]),
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        description: post.description,
        url,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        image: SITE_URL + DEFAULT_OG_IMAGE.url,
        inLanguage: "en-US",
        author,
        publisher: { "@id": author["@id"] },
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#software` },
      },
      buildFaqJsonLd(post.faqs),
    ],
  };
}

export default async function BlogPostPage(props: BlogPageProps) {
  const post = await getPost(props);
  const { comparisonTable, codeExamples } = post;

  return (
    <main className="wf-docs">
      <JsonLd data={buildPostJsonLd(post)} />
      <DeferredAvatarStyles />
      <IntentLink href="/blog" className="wf-docs-breadcrumb">
        <LinkArrow direction="left" /> Blog
      </IntentLink>

      <article>
        <header className="wf-docs-intro">
          <div className="wf-docs-title-group">
            <h1 className="wf-docs-title">{post.title}</h1>
            <div className="wf-docs-subtitle-row">
              <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
              <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
              <span>{post.readingTime}</span>
            </div>
          </div>
          <p className="wf-docs-summary">{post.intro}</p>
        </header>

        <div className="wf-docs-sections">
          <section className="wf-docs-section" aria-labelledby="live-preview">
            <div className="wf-docs-section-header">
              <h2 id="live-preview" className="wf-docs-section-title">One seed. {LIBRARY_PACKS.length} packs.</h2>
              <p className="wf-docs-lead">Every face uses the seed &ldquo;Alex&rdquo;. Hover, click, or press Enter on a face to see what it does.</p>
            </div>
            <InteractiveAvatarZone className="wf-docs-preview-row">
              {LIBRARY_PACKS.map(({ id, label }) => (
                <div key={id} className="wf-docs-preview-item">
                  <Avatar
                    name="Alex"
                    variant={id}
                    size={52}
                    shape="circle"
                    data-wf-interactive="true"
                    role="button"
                    tabIndex={0}
                    aria-label={`Animate ${label} avatar`}
                    embedStyles={false}
                  />
                  <IntentLink href={`/library/${id}`} className="wf-docs-caption wf-docs-link">
                    {label}
                  </IntentLink>
                </div>
              ))}
            </InteractiveAvatarZone>
          </section>

          {post.sections.map(({ title, paragraphs, links }, index) => (
            <section className="wf-docs-section" key={title} aria-labelledby={`guide-${index}`}>
              <h2 id={`guide-${index}`} className="wf-docs-section-title">{title}</h2>
              {paragraphs.map((paragraph) => <p key={paragraph} className="wf-docs-lead">{paragraph}</p>)}
              {links?.length ? (
                <ul className="wf-docs-lead">
                  {links.map(({ href, label }) => <li key={href}><a href={href} className="wf-docs-link">{label}</a></li>)}
                </ul>
              ) : null}
            </section>
          ))}

          {comparisonTable && (
            <section className="wf-docs-section" aria-labelledby="comparison">
              <h2 id="comparison" className="wf-docs-section-title">{comparisonTable.caption}</h2>
              <table className="wf-docs-feature-table" aria-labelledby="comparison">
                <thead>
                  <tr>{comparisonTable.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
                </thead>
                <tbody>
                  {comparisonTable.rows.map(([label, ...cells]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {cells.map((cell, index) => <td key={comparisonTable.headers[index + 1]}>{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {codeExamples?.length ? (
            <section className="wf-docs-section" aria-labelledby="examples">
              <h2 id="examples" className="wf-docs-section-title">Try the code</h2>
              {codeExamples.map(({ title, code, language }) => (
                <div key={title} className="wf-docs-section">
                  <h3 className="wf-docs-prop-title">{title}</h3>
                  <CodeBlock language={language} code={code} />
                </div>
              ))}
            </section>
          ) : null}

          <section className="wf-docs-section" aria-labelledby="faq">
            <h2 id="faq" className="wf-docs-section-title">Frequently asked questions</h2>
            <DocsFaq items={post.faqs} />
          </section>

          <section className="wf-docs-section" aria-labelledby="related">
            <h2 id="related" className="wf-docs-section-title">More avatar guides</h2>
            <ul className="wf-docs-lead">
              {post.relatedSlugs.map((slug) => {
                const related = findBlogPost(slug);
                return related && (
                  <li key={slug}>
                    <IntentLink href={`/blog/${slug}`} className="wf-docs-link">{related.title}</IntentLink>
                  </li>
                );
              })}
            </ul>
            <p className="wf-docs-lead">
              Want to see the faces? Try the <IntentLink href="/library" className="wf-docs-link">avatar library</IntentLink>.
              For props and imports, head to the <IntentLink href="/docs" className="wf-docs-link">docs</IntentLink>.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
