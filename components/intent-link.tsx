"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// Avoid fetching the whole avatar catalog or every checkout on viewport entry.
// On intent, fetch the full page: partial prefetches of dynamic routes are discarded on click.
// Checkout keeps the partial one so its availability is read when the page opens.
export default function IntentLink({ href, onPointerEnter, onFocus, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [target, setTarget] = useState<typeof href | null>(null);
  const onIntent = String(href).startsWith("/sponsor/checkout/") ? null : true;

  return (
    <Link
      {...props}
      href={href}
      prefetch={target === href ? onIntent : false}
      onPointerEnter={(event) => { setTarget(href); onPointerEnter?.(event); }}
      onFocus={(event) => { setTarget(href); onFocus?.(event); }}
    />
  );
}
