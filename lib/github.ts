export const GITHUB_REPO = "AdityaKodez/winkfold";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const GITHUB_API_URL = `https://api.github.com/repos/${GITHUB_REPO}`;
export const GITHUB_STAR_NUDGE_EVENT = "winkfold:github-star-nudge";

export function triggerGitHubStarNudge() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(GITHUB_STAR_NUDGE_EVENT));
}

const compactNumberFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatStarCount(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount < 1000) return String(safeCount);
  return compactNumberFormatter.format(safeCount).toLowerCase();
}

export function parseGitHubStarCount(payload: unknown): number | null {
  if (typeof payload !== "object" || payload === null) return null;
  const count = Reflect.get(payload, "stargazers_count");
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) {
    return null;
  }
  return Math.floor(count);
}

/**
 * Fetches the public repository star count from the GitHub REST API without auth.
 * Cached by Next.js for 1 hour; only HTTP 200 responses are cached, so once a
 * repository becomes public the next revalidation picks up the live count.
 */
export async function getGitHubStars(): Promise<number | null> {
  try {
    const response = await fetch(GITHUB_API_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "winkfold",
      },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) return null;
    const data: unknown = await response.json();
    return parseGitHubStarCount(data);
  } catch {
    return null;
  }
}
