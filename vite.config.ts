import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";

export default defineConfig({
  environments: {
    client: {
      build: {
        rolldownOptions: {
          preserveEntrySignatures: false,
          output: {
            codeSplitting: {
              experimentalInlineCommonChunks: { maxSize: 20_000 },
            },
          },
        },
      },
    },
  },
  resolve: {
    alias: {
      "@/lib/sponsor-audience": fileURLToPath(new URL("./lib/sponsor-audience.worker.ts", import.meta.url)),
      "@/lib/render-png": fileURLToPath(new URL("./lib/render-png.worker.ts", import.meta.url)),
    },
  },
  plugins: [
    {
      name: "bauhaus-preview-client-stub",
      enforce: "pre",
      resolveId(id) {
        if (
          this.environment?.name === "client" &&
          (id.endsWith("/bauhaus-preview-markup") || id.endsWith("/bauhaus-preview-markup.ts"))
        ) {
          return fileURLToPath(new URL("./app/docs/boring-avatars-alternative/bauhaus-preview-markup.client.ts", import.meta.url));
        }
      },
    },
    {
      name: "pack-grid-ssr-client-stub",
      enforce: "pre",
      resolveId(id) {
        if (
          this.environment?.name === "client" &&
          (id === "@/lib/pack-grid-ssr" || id.endsWith("/lib/pack-grid-ssr") || id.endsWith("/lib/pack-grid-ssr.tsx"))
        ) {
          return fileURLToPath(new URL("./lib/pack-grid-ssr.client.ts", import.meta.url));
        }
      },
      load(id) {
        if (this.environment?.name === "client" && id.endsWith("/lib/pack-grid-ssr.tsx")) {
          return "export const renderPackGridHtml = null; export const libraryGridSsrArtwork = null;\n";
        }
      },
    },
    vinext({ cache: { data: kvDataAdapter() } }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
