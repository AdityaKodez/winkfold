"use client";

import { useEffect, useMemo, useState } from "react";
import { DisclosureChevron } from "@/components/icons";

export interface DocsTocItem {
  readonly id: string;
  readonly label: string;
}

export interface DocsTocGroup {
  readonly label: string;
  readonly links: readonly DocsTocItem[];
}

type TocProps =
  | { items: readonly DocsTocItem[]; groups?: never; onActiveChange?: (id: string) => void }
  | { groups: readonly DocsTocGroup[]; items?: never; onActiveChange?: never };

export function DocsToc({ items: flatItems, groups, onActiveChange }: TocProps) {
  const items = useMemo(() => flatItems ?? groups.flatMap(group => group.links), [flatItems, groups]);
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

  function renderLinks(links: readonly DocsTocItem[]) {
    return (
      <ul className="wf-docs-toc-list">
        {links.map(item => (
          <li key={item.id}>
            <a href={`#${item.id}`} className="wf-docs-toc-link" aria-current={activeId === item.id ? "location" : undefined}>
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <aside className="wf-docs-toc">
      <nav className="wf-docs-toc-inner" aria-label="On this page">
        {groups ? groups.map(group => (
          <details className="wf-docs-toc-group" key={group.label} open>
            <summary
              className="wf-docs-disclosure"
              onMouseDown={(event) => event.preventDefault()}
            >
              {group.label}
              <DisclosureChevron />
            </summary>
            {renderLinks(group.links)}
          </details>
        )) : (
          <>
            <span className="wf-docs-toc-label">On this page</span>
            {renderLinks(items)}
          </>
        )}
      </nav>
    </aside>
  );
}
