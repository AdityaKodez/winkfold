export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];
export type AvatarSeason = Season | "auto";

export function currentSeason(date = new Date()): Season {
  const month = date.getUTCMonth() + 1;
  if (month < 3 || month === 12) return "winter";
  if (month < 6) return "spring";
  if (month < 9) return "summer";
  return "autumn";
}

export function resolveSeason(value?: AvatarSeason): Season | undefined {
  if (value === "auto") return currentSeason();
  if (value !== undefined && !SEASONS.includes(value)) throw new RangeError("Invalid avatar season");
  return value;
}
