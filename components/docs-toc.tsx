"use client";

import { useEffect, useState } from "react";

export interface DocsTocItem {
  readonly id: string;
  readonly label: string;
}

export function DocsToc({ items, onActiveChange }: {
  items: readonly DocsTocItem[];
  onActiveChange?: (id: string) => void;
}) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    const headings = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => el !== null);
    if (!headings.length) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      let current = "";
      const offset = 148;
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= offset) current = h.id;
        else break;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
        current = headings[headings.length - 1].id;
      }
      // Before the first heading, keep the first link highlighted while the Library dock rotates sponsors.
      setActiveId(current || headings[0].id);
      onActiveChange?.(current);
    };

    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items, onActiveChange]);

  return (
    <aside className="wf-docs-toc">
      <nav className="wf-docs-toc-inner" aria-label="On this page">
        <span className="wf-docs-toc-label">On this page</span>
        <ul className="wf-docs-toc-list">
          {items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} className="wf-docs-toc-link" aria-current={activeId === item.id ? "location" : undefined}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
