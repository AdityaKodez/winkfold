import { unstable_cache } from "next/cache";
import { fallbackAudience, lastCompleteDay, refreshAudience } from "./tracwell-audience";

// Next.js development and self-hosting. Cloudflare reads the scheduled KV snapshot.
const dailyReport = unstable_cache(
  (through: string) => refreshAudience(process.env.TRACWELL_API_KEY!.trim(), through),
  ["winkfold-sponsor-audience-v1"],
  { revalidate: 86400 },
);

export async function getSponsorAudience() {
  if (!process.env.TRACWELL_API_KEY?.trim()) return fallbackAudience;
  try {
    return await dailyReport(lastCompleteDay(Date.now()));
  } catch (error) {
    console.error("Could not refresh sponsor audience", error);
    return fallbackAudience;
  }
}
