"use client";

import { useEffect, type ComponentProps } from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

// Same effect as next-themes' disableTransitionOnChange, which also runs on mount
// and restyles the whole page twice for a theme the inline script already applied.
function useInstantThemeChange() {
  useEffect(() => {
    const root = document.documentElement;
    let dark = root.classList.contains("dark");
    const observer = new MutationObserver(() => {
      if (dark === root.classList.contains("dark")) return;
      dark = !dark;
      const style = document.createElement("style");
      style.textContent = "*,*::before,*::after{transition:none!important}";
      document.head.append(style);
      void getComputedStyle(document.body).opacity;
      setTimeout(() => style.remove(), 1);
    });
    observer.observe(root, { attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
}

export default function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  useInstantThemeChange();
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
