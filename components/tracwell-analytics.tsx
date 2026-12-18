"use client";

import { useEffect } from "react";
import { getTracwell } from "@/lib/tracwell";

export default function TracwellAnalytics() {
  useEffect(() => {
    const start = () => { void getTracwell(); };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = globalThis.setTimeout(start, 1200);
    return () => globalThis.clearTimeout(timer);
  }, []);

  return null;
}
