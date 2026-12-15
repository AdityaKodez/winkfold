import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    ".cloudflare/**",
    ".vinext/**",
    ".wrangler/**",
    "dist/**",
    "previews/**",
    "node_modules/**",
    "next-env.d.ts",
    "public/art/**",
    "packages/avatars/dist/**",
  ])
]);
