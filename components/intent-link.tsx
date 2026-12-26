"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// Avoid fetching the whole avatar catalog or every checkout on viewport entry.
// On intent, fetch the full page: partial prefetches of dynamic routes are discarded on click.
export default function IntentLink({ href, onPointerEnter, onFocus, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [target, setTarget] = useState<typeof href | null>(null);

  return (
    <Link
      {...props}
      href={href}
      prefetch={target === href}
      onPointerEnter={(event) => { setTarget(href); onPointerEnter?.(event); }}
      onFocus={(event) => { setTarget(href); onFocus?.(event); }}
    />
  );
}
