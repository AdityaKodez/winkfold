import { hashSeed, isDefaultPack } from "./engine.js";
import { AVATAR_IDS } from "./generated/ids.js";
import type { AvatarId, AvatarVariant } from "./generated/types.js";

export interface AssignAvatarsOptions {
  /** Applies to new assignments only. Defaults to the standard name-based pool. */
  variant?: AvatarVariant;
  /** Previously saved full IDs, keyed by stable user ID. */
  existing?: Readonly<Record<string, string | null | undefined>>;
}

export interface AvatarAssignments {
  /** One entry for each requested user. A null value means the pool was exhausted. */
  assignments: Record<string, AvatarId | null>;
  unassigned: string[];
}

/**
 * Supply the entire current roster on each call. Save the returned assignments
 * in the app and pass them back as existing to keep faces across roster changes.
 */
export function assignAvatars(
  userIds: readonly string[],
  { variant = "all", existing = {} }: AssignAvatarsOptions = {}
): AvatarAssignments {
  const choices = AVATAR_IDS.filter(id => {
    const pack = id.slice(0, id.indexOf("/"));
    return variant === "all" ? isDefaultPack(pack) : pack === variant;
  });
  if (!choices.length) throw new RangeError(`Unknown avatar variant: ${variant}`);
  if (!Array.isArray(userIds) || userIds.some(id => typeof id !== "string" || !id.trim())) {
    throw new TypeError("Expected an array of non-empty user IDs.");
  }

  // Stable tie-breaking on first assignment, independent of display order or locale.
  const users = [...new Set(userIds)].sort();
  const assignments: AvatarAssignments["assignments"] = Object.fromEntries(users.map(id => [id, null]));
  const used = new Set<AvatarId>();
  for (const user of users) {
    if (!Object.prototype.hasOwnProperty.call(existing, user)) continue;
    const saved = existing[user];
    if (saved == null) continue;
    const avatar = AVATAR_IDS.find(id => id === saved);
    if (!avatar) throw new RangeError(`Unknown saved avatar ID: ${saved}`);
    if (used.has(avatar)) throw new RangeError(`Duplicate saved avatar ID: ${avatar}`);
    assignments[user] = avatar;
    used.add(avatar);
  }

  // Reserve natural matches first, just like AvatarGroup. A collision must
  // never force an unrelated member to change their default face.
  const collisions: string[] = [];
  for (const user of users) {
    if (assignments[user]) continue;
    const avatar = choices[hashSeed(user.trim()) % choices.length];
    if (used.has(avatar)) {
      collisions.push(user);
    } else {
      assignments[user] = avatar;
      used.add(avatar);
    }
  }

  const unassigned: string[] = [];
  for (const user of collisions) {
    const start = hashSeed(user.trim()) % choices.length;
    for (let offset = 1; offset < choices.length; offset++) {
      const avatar = choices[(start + offset) % choices.length];
      if (used.has(avatar)) continue;
      assignments[user] = avatar;
      used.add(avatar);
      break;
    }
    if (!assignments[user]) unassigned.push(user);
  }
  return { assignments, unassigned };
}
