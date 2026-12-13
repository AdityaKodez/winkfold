import { currentSeason, type Season } from "./calendar.js";

const listeners = new Set<() => void>();
let lastSeason: Season;
let timer: number;

// One alarm for every live avatar. Recheck on wake and after a clock change.
function checkSeason() {
  window.clearTimeout(timer);
  const now = new Date();
  const next = currentSeason(now);
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  timer = window.setTimeout(checkSeason, midnight - now.getTime());
  if (lastSeason === next) return;
  lastSeason = next;
  listeners.forEach(notify => notify());
}

export function subscribeSeason(notify: () => void) {
  if (listeners.size === 0) {
    lastSeason = currentSeason();
    checkSeason();
    window.addEventListener("pageshow", checkSeason);
    document.addEventListener("visibilitychange", checkSeason);
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", checkSeason);
      document.removeEventListener("visibilitychange", checkSeason);
    }
  };
}
