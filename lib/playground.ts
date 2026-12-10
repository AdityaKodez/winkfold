import { ALL_AVATARS, PALETTES, type AvatarMotion, type AvatarShape, type AvatarVariant, type PaletteName, type ProfileReaction } from "@winkfold/avatars/core";

export interface PlaygroundSettings {
  mode: "avatar" | "group";
  name: string;
  variant: AvatarVariant;
  avatar: string;
  shape: AvatarShape;
  palette: PaletteName | "default";
  colors: string;
  background: string;
  motion: AvatarMotion;
  interactive: boolean;
  reaction: ProfileReaction | "none";
  photo: string;
  size: number;
  names: string;
  max: number;
  overlap: number;
  ringWidth: number;
}

export const DEFAULT_SETTINGS: PlaygroundSettings = {
  mode: "avatar", name: "Winkfold", variant: "doodles", avatar: "", shape: "auto", palette: "default", colors: "", background: "", motion: "auto", interactive: true, reaction: "none", photo: "", size: 256, names: "Ada, Grace, Alan, Katherine, Hedy, Mary", max: 5, overlap: 18, ringWidth: 2,
};

const allowed = <T extends string>(value: string | null, options: readonly T[], fallback: T): T => options.includes(value as T) ? value as T : fallback;
const number = (value: string | null, fallback: number, min: number, max: number) => {
  if (value === null || value.trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.round(parsed))) : fallback;
};

export function settingsFromParams(params: URLSearchParams): PlaygroundSettings {
  const variant = allowed(params.get("variant"), ["all", "doodles", "blocks", "profiles", "bloom"] as const, DEFAULT_SETTINGS.variant);
  const requestedAvatar = params.get("avatar") ?? "";
  return {
    mode: allowed(params.get("mode"), ["avatar", "group"] as const, "avatar"),
    name: (params.get("name") ?? DEFAULT_SETTINGS.name).slice(0, 120), variant,
    avatar: ALL_AVATARS.some((item) => item.id === requestedAvatar && (variant === "all" || item.pack === variant)) ? requestedAvatar : "",
    shape: allowed(params.get("shape"), ["auto", "circle", "squircle", "square"] as const, "auto"),
    palette: allowed(params.get("palette"), ["default", ...Object.keys(PALETTES) as PaletteName[]], "default"),
    colors: (params.get("colors") ?? "").slice(0, 200), background: (params.get("background") ?? "").slice(0, 40),
    motion: allowed(params.get("motion"), ["auto", "hover", "always", "off"] as const, "auto"),
    interactive: !["false", "0"].includes((params.get("interactive") ?? "").trim().toLowerCase()),
    reaction: allowed(params.get("reaction"), ["none", "delight", "curious", "sleepy"] as const, "none"),
    photo: (params.get("photo") ?? "").slice(0, 500),
    size: number(params.get("size"), 256, 16, 512), names: (params.get("names") ?? DEFAULT_SETTINGS.names).slice(0, 500),
    max: number(params.get("max"), 5, 1, 12), overlap: number(params.get("overlap"), 18, 0, 60), ringWidth: number(params.get("ringWidth"), 2, 0, 8),
  };
}

export const MAX_CUSTOM_COLORS = 12;
export const parseCustomColors = (value: string) => value.split(",").map((color) => color.trim()).filter(Boolean).slice(0, MAX_CUSTOM_COLORS);

export function settingsParams(settings: PlaygroundSettings): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(settings)) if (value !== DEFAULT_SETTINGS[key as keyof PlaygroundSettings]) params.set(key, String(value));
  return params;
}

export function avatarApiUrl(settings: PlaygroundSettings, format: "svg" | "png", download = false): string {
  const params = new URLSearchParams({ name: settings.name, variant: settings.variant, shape: settings.shape, size: String(settings.size), format, download: download ? "1" : "0" });
  if (settings.avatar) params.set("avatar", settings.avatar);
  if (settings.colors.trim()) params.set("colors", settings.colors);
  else if (settings.palette !== "default") params.set("palette", settings.palette);
  if (settings.background.trim()) params.set("background", settings.background);
  if (settings.motion !== "hover") params.set("motion", settings.motion);
  if (settings.reaction !== "none") params.set("reaction", settings.reaction);
  return `/api/avatar?${params}`;
}

export const supportsPhoto = (target: "react" | "rsc" | "js" | "html" | "url") => target !== "js" && target !== "url";

export function buildPlaygroundSnippet(settings: PlaygroundSettings, target: "react" | "rsc" | "js" | "html" | "url"): string {
  const colors = settings.colors.trim() ? parseCustomColors(settings.colors) : settings.palette === "default" ? undefined : settings.palette;
  const options = { name: settings.name, variant: settings.variant, ...(settings.avatar && { avatar: settings.avatar }), size: settings.size, shape: settings.shape, ...(colors && { colors }), ...(settings.background && { background: settings.background }), motion: settings.motion, ...(settings.reaction !== "none" && { reaction: settings.reaction }) };
  const entries = Object.entries(options).map(([key, value]) => `${key}={${JSON.stringify(value)}}`).join(" ");
  if (settings.mode === "group") {
    const names = settings.names.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 30);
    return `import { AvatarGroup } from "@winkfold/avatars${target === "rsc" ? "/server" : ""}";\n\n<AvatarGroup names={${JSON.stringify(names)}} variant={${JSON.stringify(settings.variant)}} shape={${JSON.stringify(settings.shape)}}${colors ? ` colors={${JSON.stringify(colors)}}` : ""}${settings.background ? ` background={${JSON.stringify(settings.background)}}` : ""} size={${settings.size}} max={${settings.max}} overlap={${settings.overlap}} ringWidth={${settings.ringWidth}} motion={${JSON.stringify(settings.motion)}}${settings.interactive && target === "react" ? " interactive" : ""} />`;
  }
  if (target === "react" || target === "rsc") return `import { Avatar } from "@winkfold/avatars${target === "rsc" ? "/server" : ""}";\n\n<Avatar ${entries}${settings.photo ? ` src={${JSON.stringify(settings.photo)}} alt={${JSON.stringify(settings.name)}}` : ""}${settings.interactive && target === "react" ? " interactive" : ""} />`;
  if (target === "js") return `import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg(${JSON.stringify(options, null, 2)});`;
  if (target === "url") return avatarApiUrl(settings, "svg");
  const htmlOptions = { ...options, ...(settings.photo && { src: settings.photo, alt: settings.name || "Avatar" }) };
  const attrs = Object.entries(htmlOptions).map(([key, value]) => `${key}="${String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`).join(" ");
  return `<script type="module">\n  import "@winkfold/avatars/web/register";\n</script>\n\n<winkfold-avatar ${attrs}${settings.interactive ? " interactive" : ""}></winkfold-avatar>`;
}
