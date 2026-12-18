import type { EventProperties, TracwellClient } from "tracwell";

const DEFAULT_TRACWELL_PROJECT_KEY = "tw_live_c3d28a7c9088418f80527acdf4246d62";

let client: TracwellClient | null = null;
let clientPromise: Promise<TracwellClient | null> | null = null;

export function getTracwell(): Promise<TracwellClient | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(null);
  }
  if (client) return Promise.resolve(client);
  if (!clientPromise) {
    clientPromise = import("tracwell")
      .then(({ createTracwell }) => {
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
      })
      .catch(() => {
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}

export function trackEvent(eventName: string, properties?: EventProperties): void {
  if (client) {
    client.track(eventName, properties);
    return;
  }
  void getTracwell().then((resolved) => resolved?.track(eventName, properties));
}
