import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Winkfold",
    short_name: "Winkfold",
    description: "Animated, interactive, deterministic SVG avatars for React, RSC, Web Components, and the web.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#252324",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
