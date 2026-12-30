import { assignAvatars } from "@winkfold/avatars/assign";
import type { AvatarProps } from "@winkfold/avatars/art/react";
import type { AvatarSeason } from "@winkfold/avatars/art";
import { SEASONS } from "./avatar-engine";
import { SHARED_PACKS, type SharedPack } from "./avatar-packs";
import { paletteColors, type PaletteSelection } from "./library-palettes";
import { FALLBACK_NAME, type LibrarySessionState } from "./library-preferences";

export type PreviewAvatarProps = Pick<AvatarProps,
  "name" | "avatar" | "variant" | "shape" | "colors" | "size" | "motion" | "interactive" |
  "title" | "reaction" | "role" | "season"
>;

export function docsIdentity(name: string, pack: SharedPack, shape: LibrarySessionState["shape"], palette: PaletteSelection) {
  return { name: name.trim() || FALLBACK_NAME, variant: pack, shape, colors: paletteColors(palette) };
}

type Identity = ReturnType<typeof docsIdentity>;

export const lineupPreview = (identity: Identity, pack: SharedPack): PreviewAvatarProps => ({
  ...identity, variant: pack, size: 56, interactive: true, motion: identity.variant === pack ? "auto" : "hover", role: "presentation",
});

export const seasonOptions = ["auto", ...SEASONS] as const;
export const seasonPreview = (identity: Identity, season: AvatarSeason): PreviewAvatarProps => ({
  ...identity, season, size: 48, motion: "hover", role: "presentation",
});

const exampleOptions = <K extends string, V extends string | number>(key: K, values: readonly V[]) =>
  values.map(label => ({ label, override: { [key]: label } as Record<K, V> }));

const examples = {
  variant: exampleOptions("variant", SHARED_PACKS.map(pack => pack.id)),
  shape: exampleOptions("shape", ["auto", "circle", "squircle", "square"] as const),
  size: exampleOptions("size", [24, 32, 40, 56, 80]),
};

export type IdentityKind = "usage" | "name" | "variant" | "size" | "shape" | "colors" | "motion" | "interactive";

export function identityPreviews(kind: IdentityKind, props: Identity, palette: PaletteSelection): {
  label?: string | number; avatar: PreviewAvatarProps; swatches?: NonNullable<PreviewAvatarProps["colors"]>;
}[] {
  if (kind === "usage" || kind === "name") {
    return [{ avatar: { ...props, size: kind === "usage" ? 56 : 52, interactive: kind === "usage", title: true } }];
  }
  if (kind === "motion") return [{ label: "hover to play", avatar: { ...props, size: 56, motion: "hover", title: true } }];
  if (kind === "interactive") return [
    { label: "eye tracking", avatar: { ...props, variant: "blocks", size: 56, interactive: true, title: "Eye-tracking block" } },
    { label: "click to react", avatar: { ...props, variant: "profiles", size: 56, interactive: true, role: "presentation", reaction: null } },
    { label: "tilt & pop", avatar: { ...props, variant: "bauhaus", size: 56, interactive: true, title: "Bauhaus tilt and pop" } },
    { label: "press & gaze", avatar: { ...props, variant: "stamps", size: 56, interactive: true, title: "Ink press and gaze stamp" } },
  ];
  if (kind === "colors") {
    return [...new Set([props.colors ?? "vivid", "editorial", "ocean", "mono", "vivid"] as const)].slice(0, 4).map(colors => {
      const label = typeof colors === "string" ? colors : palette;
      return { label, avatar: { ...props, colors, size: 48, motion: "hover", title: `${props.name} (${label})` }, swatches: colors };
    });
  }
  return examples[kind].map(({ label, override }) => ({
    label, avatar: { ...props, size: 52, ...override, motion: "hover", title: `${props.name} (${label})` },
  }));
}

// Mia and Leo both resolve to bauhaus/dizzy. Their stable IDs make the collision reproducible.
const team = [
  { id: "u3", name: "Ada Chen", role: "Owner" },
  { id: "u7", name: "Sam Rivera", role: "Editor" },
  { id: "u29", name: "Mia Park", role: "Editor" },
  { id: "u20", name: "Leo Kim", role: null },
];
const originalTeam = team.slice(0, -1);
const saved = assignAvatars(originalTeam.map(member => member.id), { variant: "bauhaus" }).assignments;

export function teamRoster(joined: boolean, reuse: boolean) {
  const roster = joined ? team : originalTeam;
  const { assignments } = assignAvatars(roster.map(member => member.id), {
    variant: "bauhaus", existing: reuse ? saved : undefined,
  });
  return roster.map(member => ({ ...member, avatar: assignments[member.id]! }));
}

export function teamPreview(member: ReturnType<typeof teamRoster>[number]): PreviewAvatarProps {
  return {
    avatar: member.avatar, name: member.name, shape: "auto", size: 32, motion: "off", role: "presentation",
  };
}
