declare module "cloudflare:workers" {
  export const env: {
    VINEXT_KV_CACHE: import("@cloudflare/workers-types").KVNamespace;
    TRACWELL_API_KEY: string;
  };
}
