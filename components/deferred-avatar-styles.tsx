"use client";

import { useEffect } from "react";

let stylesPromise: Promise<unknown> | null = null;

export default function DeferredAvatarStyles() {
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      stylesPromise ??= Promise.all([
        import("@winkfold/avatars/styles.css"),
        import("@winkfold/avatars/styles/fruits.css"),
      ]);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <noscript>
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link rel="stylesheet" href="/library/avatar-styles.css" />
    </noscript>
  );
}
