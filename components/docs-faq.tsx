type FaqItem = {
  q: string;
  a: readonly string[];
};

export function buildFaqJsonLd(items: readonly FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a.join(" ").replaceAll("`", "") },
    })),
  };
}

export default function DocsFaq({ items }: { items: readonly FaqItem[] }) {
  return (
    <div className="wf-docs-faq">
      {items.map(({ q, a }) => (
        <details key={q} className="wf-docs-faq-item">
          <summary>
            <span>{q}</span>
            <svg className="wf-docs-faq-toggle" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M3.5 10.4Q9 9.5 16.5 9.7" />
              <path d="M9.6 3.5Q10.4 10 10.1 16.5" />
            </svg>
          </summary>
          <div className="wf-docs-faq-answer">
            {a.map((paragraph) => (
              <p key={paragraph} className="wf-docs-lead">
                {paragraph.split("`").map((part, index) => index % 2 ? <code key={index}>{part}</code> : part)}
              </p>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
