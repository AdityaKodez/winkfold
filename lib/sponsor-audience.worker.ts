import { env } from "cloudflare:workers";
import { audienceKey, fallbackAudience, type SponsorStats } from "./tracwell-audience";

export async function getSponsorAudience() {
  try {
    return await env.VINEXT_KV_CACHE.get<SponsorStats>(audienceKey, "json") ?? fallbackAudience;
  } catch (error) {
    console.error("Could not load sponsor audience", error);
    return fallbackAudience;
  }
}
