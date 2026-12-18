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
    vinext({ cache: { data: kvDataAdapter() } }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
