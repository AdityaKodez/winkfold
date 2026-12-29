import type { AvatarPack } from "@winkfold/avatars/core";

/** Packs the shared `Avatar` can draw. Fruits is only available from its own import. */
export type SharedPack = Exclude<AvatarPack, "fruits">;

export interface PackMeta {
  readonly id: AvatarPack;
  readonly label: string;
  readonly unit: string;
  readonly sampleId: string;
  readonly component: string;
  readonly groupComponent: string;
  /** Standalone React component, minified and gzipped with React external. See verify-bundles.mjs. */
  readonly bundleSize: string;
  readonly shortSummary: string;
  readonly description: string;
  readonly interaction: string;
  readonly bestFor: string;
  readonly seoTitle: string;
  readonly seoKeywords: readonly string[];
}

export const PACKS: readonly PackMeta[] = [
  {
    id: "doodles",
    label: "Doodles",
    unit: "faces",
    sampleId: "doodles/winking",
    component: "DoodlesAvatar",
    groupComponent: "DoodlesAvatarGroup",
    bundleSize: "~40.5 KiB gz",
    shortSummary: "Playful hand-drawn expressions with face tilt and click pop.",
    description: "Hand-drawn expressive SVG faces with organic ink lines, subtle idle motion, cursor tilt, and click pop micro-interactions. Drop into React, Next.js Server Components, Web Components, or plain HTML.",
    interaction: "Cursor face tilt and click pop",
    bestFor: "Consumer apps, communities, comments, and playful onboarding",
    seoTitle: "Doodles SVG Avatars - Hand-Drawn Animated Faces",
    seoKeywords: ["doodle svg avatars", "hand drawn avatars", "animated doodle avatars react", "free svg avatar pack", "expressive user avatars"],
  },
  {
    id: "blocks",
    label: "Blocks",
    unit: "blocks",
    sampleId: "blocks/bright-eyed",
    component: "BlocksAvatar",
    groupComponent: "BlocksAvatarGroup",
    bundleSize: "~22.5 KiB gz",
    shortSummary: "Bold geometric characters with cursor eye-tracking and click pop.",
    description: "Bold geometric SVG characters built for SaaS workspaces, dashboards, and team stacks. Eyes subtly track the cursor when interactive is enabled, and every character adapts cleanly to circle, squircle, and square crops.",
    interaction: "Cursor eye-tracking and click pop",
    bestFor: "SaaS workspaces, dev tools, dashboards, and team avatar stacks",
    seoTitle: "Blocks SVG Avatars - Geometric Eye-Tracking Avatars",
    seoKeywords: ["geometric svg avatars", "cursor eye tracking avatars", "boring avatars beam alternative", "react team avatars", "deterministic svg avatars"],
  },
  {
    id: "profiles",
    label: "Profiles",
    unit: "portraits",
    sampleId: "profiles/blue-boater",
    component: "ProfilesAvatar",
    groupComponent: "ProfilesAvatarGroup",
    bundleSize: "~35.2 KiB gz",
    shortSummary: "Illustrated portraits with delight, curious, and sleepy reactions.",
    description: "Illustrated human and pet portrait SVG avatars with distinctive hairstyles, headwear, and glasses. Supports interactive hover, click, and keyboard reactions (delight, curious, sleepy) plus deterministic palette recoloring.",
    interaction: "Hover, click, and keyboard reactions (delight, curious, sleepy)",
    bestFor: "User profiles, chat apps, social feeds, and photo fallbacks",
    seoTitle: "Profiles SVG Avatars - Illustrated Portrait Avatars",
    seoKeywords: ["illustrated portrait svg avatars", "free user profile avatars svg", "react profile avatar fallback", "animated portrait avatars", "mit license avatars"],
  },
  {
    id: "bloom",
    label: "Bloom",
    unit: "gradient faces",
    sampleId: "bloom/chuckle",
    component: "BloomAvatar",
    groupComponent: "BloomAvatarGroup",
    bundleSize: "~19.1 KiB gz",
    shortSummary: "Hand-painted gradient characters with custom palette support.",
    description: "Soft hand-painted SVG gradient characters that recolor cleanly from any custom hex array or built-in Winkfold palette. Opt-in via variant=\"bloom\" or the dedicated @winkfold/avatars/bloom subpath.",
    interaction: "Gentle idle motion, cursor tilt, and click pop",
    bestFor: "Design tools, brand-matched apps, AI assistants, and soft UI themes",
    seoTitle: "Bloom SVG Avatars - Animated Gradient Faces",
    seoKeywords: ["gradient svg avatars", "boring avatars marble alternative", "colorful user avatars react", "custom palette svg avatars", "animated gradient avatars"],
  },
  {
    id: "stamps",
    label: "Stamps",
    unit: "stamps",
    sampleId: "stamps/wink",
    component: "StampsAvatar",
    groupComponent: "StampsAvatarGroup",
    bundleSize: "~19.2 KiB gz",
    shortSummary: "Perforated stamps with ink-press beats and gaze.",
    description: "Perforated postage-stamp SVG avatars with crisp monochrome ink lines, cursor eye-tracking, and tactile ink-press click beats.",
    interaction: "Cursor gaze and tactile ink-press click beat",
    bestFor: "Editorial products, newsletters, and minimal UIs",
    seoTitle: "Stamps SVG Avatars - Lightweight Perforated Stamps",
    seoKeywords: ["postage stamp svg avatars", "lightweight svg avatars react", "minimalist user avatars", "tiny bundle avatar library", "animated stamp icons"],
  },
  {
    id: "pixels",
    label: "Pixels",
    unit: "pixel sprites",
    sampleId: "pixels/beret",
    component: "PixelsAvatar",
    groupComponent: "PixelsAvatarGroup",
    bundleSize: "~22.0 KiB gz",
    shortSummary: "Crisp 8-bit pixel art sprites with animation and interactive tilt.",
    description: "Handcrafted 8-bit pixel art SVG sprites with hats, headphones, crowns, and cat ears - rendered as crisp resolution-independent vectors with subtle animation and interactive tilt.",
    interaction: "Crisp pixel animation and interactive tilt",
    bestFor: "Gaming apps, developer communities, leaderboards, and retro UIs",
    seoTitle: "Pixels SVG Avatars - Free 8-Bit Pixel Art Sprites",
    seoKeywords: ["pixel art svg avatars", "8-bit avatars svg", "free pixel avatars react", "boring avatars pixel alternative", "animated pixel sprites svg"],
  },
  {
    id: "blots",
    label: "Blots",
    unit: "ink faces",
    sampleId: "blots/mlem",
    component: "BlotsAvatar",
    groupComponent: "BlotsAvatarGroup",
    bundleSize: "~20.9 KiB gz",
    shortSummary: "Minimal ink faces with a different animated expression for each character.",
    description: "A sideways glance, a sleepy nod, a double take. Each Blots face uses just a few ink marks and its own looping gesture. The ink switches between black and white to suit your palette.",
    interaction: "Animated expressions, cursor tilt and click pop",
    bestFor: "Chat, reactions, comments and small profile pictures",
    seoTitle: "Blots SVG Avatars - Minimal Animated Ink Faces",
    seoKeywords: ["minimal svg avatars", "animated ink faces", "expression avatars", "reaction faces"],
  },
  {
    id: "bauhaus",
    label: "Bauhaus",
    unit: "characters",
    sampleId: "bauhaus/dizzy",
    component: "BauhausAvatar",
    groupComponent: "BauhausAvatarGroup",
    bundleSize: "~25.5 KiB gz",
    shortSummary: "Geometric cutouts with animated eyes and shaded edges.",
    description: "Flowers spin, coils stretch and a comet winds up for a dash. All 25 Bauhaus characters have a transparent silhouette or a framed portrait with a shaded lower rim.",
    interaction: "Animated eyes, cursor tilt and click pop",
    bestFor: "Creative tools, team profiles and chat",
    seoTitle: "Bauhaus SVG Avatars - Animated Geometric Characters",
    seoKeywords: ["bauhaus svg avatars", "animated geometric avatars", "geometric character avatars"],
  },
  {
    id: "planets",
    label: "Planets",
    unit: "planets",
    sampleId: "planets/opal",
    component: "PlanetsAvatar",
    groupComponent: "PlanetsAvatarGroup",
    bundleSize: "~72.8 KiB gz",
    shortSummary: "Twenty planets with flowing clouds and luminous edges.",
    description: "Choose a planet by name or let a seed pick one. Keep its original colors or choose a palette to recolor the clouds, shadows and glowing rim. The light follows the shape you select.",
    interaction: "Looping atmospheric currents",
    bestFor: "Anonymous profiles, communities and team spaces",
    seoTitle: "Planets - Animated Gradient SVG Avatars",
    seoKeywords: ["planet avatars", "animated gradient avatars", "faceless avatars"],
  },
  {
    id: "petals",
    label: "Petals",
    unit: "flowers",
    sampleId: "petals/alstro",
    component: "PetalsAvatar",
    groupComponent: "PetalsAvatarGroup",
    bundleSize: "~295 KiB gz",
    shortSummary: "Twelve sunlit flowers with translucent petals and real shadows.",
    description: "Every flower is modeled petal by petal and lit like a macro photo, then finished with drawn edges and highlights. Leave it loose, or pick a shape and more petals grow in to fill it. There is no backdrop either way.",
    interaction: "Gentle sway, stamens that move in depth and a petal flutter on click",
    bestFor: "Wellness, lifestyle, gifting and creative profiles",
    seoTitle: "Petals - Animated Flower Avatars",
    seoKeywords: ["flower avatars", "floral profile pictures", "animated flower avatars", "faceless avatars"],
  },
  {
    id: "fruits",
    label: "Fruits",
    unit: "slices",
    sampleId: "fruits/grapefruit",
    component: "FruitsAvatar",
    groupComponent: "FruitsAvatarGroup",
    bundleSize: "~1.45 MiB gz",
    shortSummary: "Twenty painted fruit and vegetable slices that move from the inside.",
    description: "Citrus segments shift, seeds jostle and onion rings ripple. Leave a slice loose, or pick a shape and its skin follows the edge. There is no backdrop either way.",
    interaction: "Its own motion for every slice, cursor tilt and a squeeze on click",
    bestFor: "Food, recipes, wellness and playful profiles",
    seoTitle: "Fruits - Animated Fruit Slice Avatars",
    seoKeywords: ["fruit avatars", "animated fruit avatars", "fruit slice profile pictures", "faceless avatars"],
  },
];

const LIBRARY_RANK = ["fruits", "petals", "planets", "bauhaus", "blots", "doodles", "profiles", "bloom", "blocks", "pixels", "stamps"] as const;

export const LIBRARY_PACKS: readonly PackMeta[] = [
  ...LIBRARY_RANK.map((id) => {
    const pack = PACKS.find((item) => item.id === id);
    if (!pack) throw new Error(`Missing library pack: ${id}`);
    return pack;
  }),
  ...PACKS.filter((pack) => !(LIBRARY_RANK as readonly string[]).includes(pack.id)),
];

export const SHARED_PACKS = LIBRARY_PACKS.filter((pack): pack is PackMeta & { readonly id: SharedPack } => pack.id !== "fruits");

export function findAvatarPack(id: string): PackMeta | undefined {
  return PACKS.find((pack) => pack.id === id);
}

export function avatarAnchorId(id: string) {
  return `avatar-${id.replace("/", "-")}`;
}

export function randomAvatarIndex(count: number, previous: number) {
  // Skip the previous avatar without retrying random draws.
  const choices = count - (previous < 0 ? 0 : 1);
  const index = Math.floor(Math.random() * choices);
  return previous >= 0 && index >= previous ? index + 1 : index;
}
