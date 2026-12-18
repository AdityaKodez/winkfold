"use client";

import { ALL_AVATAR_ART } from "./generated/art-index.js";
import { createAvatarComponent, useAvatarSeason, type AvatarProps } from "./react/avatar-renderer.js";

export const ArtAvatar = createAvatarComponent(ALL_AVATAR_ART, "ArtAvatar");
export default ArtAvatar;
export { useAvatarSeason };
export type { AvatarProps };
