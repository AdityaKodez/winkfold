import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Type generation can run before the app's prepare-art step.
const versionFile = new URL("./public/art/version.txt", import.meta.url);
const artVersion = existsSync(versionFile) ? readFileSync(versionFile, "utf8").trim() : "";

const nextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["@resvg/resvg-js"],
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
    resolveAlias: {
      "@/lib/pack-grid-ssr": {
        browser: "./lib/pack-grid-ssr.client.ts",
      },
    },
  },
  env: { WINKFOLD_ART_QUERY: artVersion ? `?v=${artVersion}` : "" },
  async headers() {
    const noIndexRoutes = ["/api/sponsor-checkout", "/api/dodo-webhook", "/sponsor/checkout/:path*"].map(source => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
    const textureRoute = {
      source: "/art/fruit-textures/:file",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    };
    if (!artVersion) return [...noIndexRoutes, textureRoute];
    return [
      ...noIndexRoutes,
      textureRoute,
      ...["/art/:pack/:edition/:slug.svg", "/art/field-:edition.json", "/art/audience.svg"].map(source => ({
        source,
        has: [{ type: "query", key: "v", value: artVersion }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      })),
    ];
  },
  async redirects() {
    return [{ source: "/react", destination: "/docs", permanent: true }];
  },
};

export default nextConfig;
