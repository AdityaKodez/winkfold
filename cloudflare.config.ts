import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "winkfold",
    entrypoint: "./cloudflare/worker.ts",
    triggers: [triggers.scheduled({ schedule: "30 0 * * *" })],
    compatibilityDate: "2026-12-14",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      // Let static misses fall through to vinext's no-store 404. Explicit
      // exclusions also send misses to the immutable /_next/static/* rule.
      // Preserve versioned artwork headers and keep the build manifest private.
      runWorkerFirst: ["/art/*", "/vinext-client-entry-manifest.json"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
    },
  }),
});
