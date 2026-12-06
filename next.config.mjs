import { fileURLToPath } from "node:url";

const nextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) }
};

export default nextConfig;
