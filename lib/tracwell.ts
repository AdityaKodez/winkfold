import { createTracwell, type EventProperties, type TracwellClient } from "tracwell";

const DEFAULT_TRACWELL_PROJECT_KEY = "tw_live_c3d28a7c9088418f80527acdf4246d62";

let client: TracwellClient | null = null;

export function getTracwell(): TracwellClient | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  if (!client) {
    const projectKey =
      process.env.NEXT_PUBLIC_TRACWELL_PROJECT_KEY?.trim() ||
      DEFAULT_TRACWELL_PROJECT_KEY;

    client = createTracwell({
      projectKey,
      collectionMode: "private",
      consent: "granted",
      respectDoNotTrack: false,
    });
  }

  return client;
}

export function trackEvent(eventName: string, properties?: EventProperties): void {
  getTracwell()?.track(eventName, properties);
}
