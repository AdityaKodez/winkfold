"use client";

import { useEffect } from "react";
import { getTracwell } from "@/lib/tracwell";

export default function TracwellAnalytics() {
  useEffect(() => {
    getTracwell();
  }, []);

  return null;
}
