import { useId, type HTMLAttributes, type ImgHTMLAttributes, type SVGProps } from "react";
import type { AvatarId, AvatarMotion, AvatarShape, AvatarVariant, CompiledAvatar } from "../generated/types.js";
import type { PaletteName } from "../palettes.js";
import {
  SQUIRCLE_CORNER_STYLE,
  groupAvatarOverrides,
  buildAvatarSvg,
  escapeXml,
  resolveShape,
  type AvatarBaseOptions,
} from "../engine.js";
import { BASE_AVATAR_STYLE, buildAvatarImageProps, buildGroupLayout, buildStableKeys, resolveSvgA11yProps } from "./shared.js";

export interface StaticAvatarProps
  extends Omit<SVGProps<SVGSVGElement>, "name" | "color" | "children" | "title" | "width" | "height">,
    Omit<AvatarBaseOptions, "idPrefix" | "interactive"> {
  src?: string | null;
  alt?: string;
  imgProps?: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "width" | "height">;
  embedStyles?: boolean;
  nonce?: string;
}

export interface StaticAvatarGroupItem {
  name: string;
  variant?: AvatarVariant;
  avatar?: AvatarId | (string & {});
  colors?: readonly string[] | PaletteName;
  season?: AvatarBaseOptions["season"];
  title?: boolean | string;
  src?: string | null;
  alt?: string;
}

export interface StaticAvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  names: readonly (string | StaticAvatarGroupItem)[];
  /** Try a different face for matching visible avatars. Defaults to false. */
  avoidDuplicates?: boolean;
  max?: number;
  size?: number;
  overlap?: number;
  variant?: AvatarVariant;
  colors?: readonly string[] | PaletteName;
  season?: AvatarBaseOptions["season"];
  shape?: AvatarShape;
  motion?: AvatarMotion;
  background?: string;
  embedStyles?: boolean;
  nonce?: string;
  ringColor?: string;
  ringWidth?: number;
}

export function createStaticAvatarComponent<P extends StaticAvatarProps = StaticAvatarProps>(
  pool: readonly CompiledAvatar[],
  displayName: string,
  profileReactionCss?: string
) {
  function WinkfoldServerAvatar(props: P) {
    const {
      name, variant, avatar, size = 40, colors, shape, square, season,
      motion = "auto", reaction, background, title = false, embedStyles = true,
      nonce, src, alt, imgProps, className, style, ...svgProps
    } = props as StaticAvatarProps;

    const reactId = useId();

    if (src) {
      const imageProps = buildAvatarImageProps({
        src, alt, title, fallbackAlt: name?.trim() || "Avatar",
        size, resolvedShape: resolveShape(shape, square),
        className, style, imgProps,
      });
      return (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...imageProps} alt={imageProps.alt ?? ""} />
          {embedStyles ? <style nonce={nonce}>{SQUIRCLE_CORNER_STYLE}</style> : null}
        </>
      );
    }

    const activeReaction = reaction ?? null;
    const built = buildAvatarSvg(
      pool,
      { name, variant, avatar, size, colors, shape, square, season, motion, interactive: false, reaction: activeReaction, background, title, idPrefix: `wfs${reactId}` },
      profileReactionCss,
      embedStyles
    );
    const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
    const nonceAttr = nonce ? ` nonce="${escapeXml(nonce)}"` : "";
    const styleTag = built.css ? `<style${nonceAttr}>${built.css}</style>` : "";
    const a11yProps = resolveSvgA11yProps(svgProps, built.titleText, built.resolved.name, false);

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={built.viewBox}
        width={size}
        height={size}
        fill="none"
        className={built.rootClass && className ? `${built.rootClass} ${className}` : built.rootClass || className || undefined}
        style={style ? { ...BASE_AVATAR_STYLE, ...style } : BASE_AVATAR_STYLE}
        {...built.dataAttributes}
        data-wf-motion={motion}
        data-pa-reaction={built.resolved.pack === "profiles" && activeReaction ? activeReaction : undefined}
        {...svgProps}
        {...a11yProps}
        dangerouslySetInnerHTML={{ __html: `${titleTag}${styleTag}${built.innerMarkup}` }}
      />
    );
  }

  WinkfoldServerAvatar.displayName = displayName;
  return WinkfoldServerAvatar;
}

export function createStaticAvatarGroupComponent<P extends StaticAvatarGroupProps = StaticAvatarGroupProps>(
  pool: readonly CompiledAvatar[],
  AvatarComp: ReturnType<typeof createStaticAvatarComponent>,
  displayName = "AvatarGroup"
) {
  function StaticAvatarGroup({
    names, avoidDuplicates = false, max = 5, size = 36, overlap, variant, colors, season, shape = "circle",
    motion = "hover", background, embedStyles = true, nonce, ringColor = "var(--wf-ring, Canvas)",
    ringWidth = 2, className, style, ...rest
  }: P) {
    const visible = names.slice(0, Math.max(1, max)).map((entry) => (typeof entry === "string" ? { name: entry } : entry));
    const overrides = avoidDuplicates ? groupAvatarOverrides(pool, visible, variant, colors) : undefined;
    const visibleKeys = buildStableKeys(visible, (item) => `${item.name}:${item.avatar ?? ""}`);
    const overflow = Math.max(0, names.length - visible.length);
    const overlapPx = overlap ?? Math.round(size * 0.2);
    const { containerStyle, frameStyle, badgeStyle } = buildGroupLayout(shape, size, ringWidth, ringColor, style);

    return (
      <div role="group" aria-label={`${names.length} avatars`} className={className} style={containerStyle} data-wf-group="true" {...rest}>
        {visible.map((item, index) => (
          <span key={visibleKeys[index]} style={{ position: "relative", flex: "none", marginInlineStart: index ? -overlapPx : 0 }}>
            <AvatarComp
              name={item.name}
              variant={item.variant ?? variant}
              avatar={overrides?.[index] ?? item.avatar}
              colors={item.colors ?? colors}
              season={item.season ?? season}
              size={size}
              shape={shape}
              motion={motion}
              background={background}
              embedStyles={embedStyles}
              nonce={nonce}
              src={item.src}
              alt={item.alt}
              title={item.title ?? item.name}
              style={frameStyle}
            />
          </span>
        ))}
        {overflow > 0 && (
          <span style={badgeStyle} role="img" aria-label={`${overflow} more members`} data-wf-overflow="true">+{overflow}</span>
        )}
      </div>
    );
  }

  StaticAvatarGroup.displayName = displayName;
  return StaticAvatarGroup;
}
