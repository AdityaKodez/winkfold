"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";

export default function LazyMigrationExample() {
  const placeholder = useRef<HTMLDivElement>(null);
  const [Example, setExample] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = placeholder.current;
    if (!element) return;
    let active = true;
    const load = () => {
      void import("@/components/migration-example").then(
        ({ default: MigrationExample }) => { if (active) setExample(() => MigrationExample); },
        () => { if (active) setFailed(true); },
      );
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer?.disconnect();
      load();
    }, { rootMargin: "300px 0px" });
    if (observer) observer.observe(element);
    else load();
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, []);

  return Example ? <Example /> : (
    <div ref={placeholder} className="wf-docs-migration-placeholder">
      {failed && <p role="status">The example couldn’t load. Reload the page to try again.</p>}
    </div>
  );
}
