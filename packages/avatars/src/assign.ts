import { hashSeed, isDefaultPack } from "./engine.js";
import { AVATAR_IDS } from "./generated/ids.js";
import type { AvatarId, AvatarVariant } from "./generated/types.js";

const ids = new Set<string>(AVATAR_IDS);
const pools: Record<string, AvatarId[]> = Object.create(null);
pools.all = [];
for (const id of AVATAR_IDS) {
  const pack = id.slice(0, id.indexOf("/"));
  (pools[pack] ??= []).push(id);
  if (isDefaultPack(pack)) pools.all.push(id);
}

export interface AssignAvatarsOptions {
  /** Applies to new assignments only. Defaults to the standard name-based pool. */
  variant?: AvatarVariant | "fruits";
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
  const choices = typeof variant === "string" ? pools[variant] : undefined;
  if (!choices?.length) throw new RangeError(`Unknown avatar variant: ${variant}`);
  if (!Array.isArray(userIds) || userIds.some(id => typeof id !== "string" || !id.trim())) {
    throw new TypeError("Expected an array of non-empty user IDs.");
  }

  // Stable tie-breaking on first assignment, independent of display order or locale.
  const users = [...new Set(userIds)].sort();
  const assignments: AvatarAssignments["assignments"] = Object.fromEntries(users.map(id => [id, null]));
  const used = new Set<AvatarId>();
  let remaining = choices.length;
  for (const user of users) {
    if (!Object.prototype.hasOwnProperty.call(existing, user)) continue;
    const saved = existing[user];
    if (saved == null) continue;
    if (!ids.has(saved)) throw new RangeError(`Unknown saved avatar ID: ${saved}`);
    const avatar = saved as AvatarId;
    if (used.has(avatar)) throw new RangeError(`Duplicate saved avatar ID: ${avatar}`);
    assignments[user] = avatar;
    used.add(avatar);
    if (choices.includes(avatar)) remaining--;
  }

  // Reserve natural matches first, just like AvatarGroup. A collision must
  // never force an unrelated member to change their default face.
  const collisions: [string, number][] = [];
  for (const user of users) {
    if (assignments[user]) continue;
    const start = hashSeed(user.trim()) % choices.length;
    const avatar = choices[start];
    if (used.has(avatar)) {
      collisions.push([user, start]);
    } else {
      assignments[user] = avatar;
      used.add(avatar);
      remaining--;
    }
  }

  const unassigned: string[] = [];
  for (const [user, start] of collisions) {
    for (let offset = 1; remaining && offset < choices.length; offset++) {
      const avatar = choices[(start + offset) % choices.length];
      if (used.has(avatar)) continue;
      assignments[user] = avatar;
      used.add(avatar);
      remaining--;
      break;
    }
    if (!assignments[user]) unassigned.push(user);
  }
  return { assignments, unassigned };
}
