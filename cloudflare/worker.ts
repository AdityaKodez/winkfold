import handler from "vinext/server/fetch-handler";
import { audienceKey, fallbackAudience, lastCompleteDay, refreshAudience, type SponsorStats } from "../lib/tracwell-audience";

const worker = {
  ...handler,
  async scheduled(event: { scheduledTime: number }, env: typeof import("cloudflare:workers").env) {
    const key = env.TRACWELL_API_KEY?.trim();
    if (!key) throw new Error("Missing TRACWELL_API_KEY");
    const kv = env.VINEXT_KV_CACHE;
    const through = lastCompleteDay(event.scheduledTime);
    const previous = await kv.get<SponsorStats>(audienceKey, "json") ?? fallbackAudience;
    if (previous.through >= through) return;
    const stats = await refreshAudience(key, through, previous);
    await kv.put(audienceKey, JSON.stringify(stats));
  },
};

export default worker;
