import { packageName } from "@/lib/avatar-package";

const NPM_DOWNLOADS_URL = `https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(packageName)}`;
const NPM_SUCCESS_TTL_MS = 15 * 60 * 1000;
const NPM_FAILURE_TTL_MS = 3 * 60 * 1000;

let cachedDownloadsEntry: { value: number | null; expiresAt: number } | null = null;
let inflightDownloadsRequest: Promise<number | null> | null = null;

export function parseNpmDownloadCount(payload: unknown): number | null {
  if (typeof payload !== "object" || payload === null) return null;
  const count = Reflect.get(payload, "downloads");
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) return null;
  return Math.floor(count);
}

/**
 * Fetches weekly npm downloads for @winkfold/avatars without auth.
 * Cached by Next.js for 1 hour with short in-memory TTL + in-flight coalescing.
 */
export async function getNpmWeeklyDownloads(): Promise<number | null> {
  const now = Date.now();
  if (cachedDownloadsEntry && cachedDownloadsEntry.expiresAt > now) {
    return cachedDownloadsEntry.value;
  }
  if (inflightDownloadsRequest) return inflightDownloadsRequest;

  inflightDownloadsRequest = (async () => {
    try {
      const response = await fetch(NPM_DOWNLOADS_URL, {
        headers: { Accept: "application/json", "User-Agent": "winkfold" },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) {
        cachedDownloadsEntry = { value: null, expiresAt: Date.now() + NPM_FAILURE_TTL_MS };
        return null;
      }
      const data: unknown = await response.json();
      const count = parseNpmDownloadCount(data);
      cachedDownloadsEntry = {
        value: count,
        expiresAt: Date.now() + (count !== null ? NPM_SUCCESS_TTL_MS : NPM_FAILURE_TTL_MS),
      };
      return count;
    } catch {
      cachedDownloadsEntry = { value: null, expiresAt: Date.now() + NPM_FAILURE_TTL_MS };
      return null;
    } finally {
      inflightDownloadsRequest = null;
    }
  })();

  return inflightDownloadsRequest;
}
