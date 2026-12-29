"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";

export default function LazyMigrationExample({ children }: { children: ReactNode }) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [Example, setExample] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  const [fallbackFocused, setFallbackFocused] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () => {
      void import("@/components/migration-example").then(
        ({ default: MigrationExample }) => { if (active) setExample(() => MigrationExample); },
        () => { if (active) setFailed(true); },
      );
    };
    const observer = typeof IntersectionObserver !== "undefined" && new IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "300px 0px" });
    if (observer) observer.observe(placeholder.current!);
    else load();
    return () => {
      active = false;
      if (observer) observer.disconnect();
    };
  }, []);

  return Example && !fallbackFocused ? <Example /> : (
    <div
      ref={placeholder}
      className="wf-docs-migration-placeholder"
      onFocus={() => setFallbackFocused(true)}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) setFallbackFocused(false);
      }}
    >
      {children}
      {failed && <p role="status">The example couldn’t load. Reload the page to try again.</p>}
    </div>
  );
}
