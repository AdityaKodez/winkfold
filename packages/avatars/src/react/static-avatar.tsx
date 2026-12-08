import {
  useId,
  type CSSProperties,
  type HTMLAttributes,
  type ImgHTMLAttributes,
  type SVGProps,
} from "react";
import type {
  AvatarId,
  AvatarMotion,
  AvatarShape,
  AvatarVariant,
  CompiledAvatar,
  ProfileReaction,
} from "../generated/types.js";
import type { PaletteName } from "../palettes.js";
import {
  buildAvatarSvg,
  escapeXml,
  resolveShape,
  type AvatarBaseOptions,
} from "../engine.js";

export interface StaticAvatarProps
  extends Omit<
      SVGProps<SVGSVGElement>,
      "name" | "color" | "children" | "title" | "width" | "height"
    >,
    Omit<AvatarBaseOptions, "idPrefix" | "interactive"> {
  /** Optional photo URL. Renders a clipped <img> when provided; falls back to SVG when absent. */
  src?: string | null;
  /** Accessible alt text when rendering src. */
  alt?: string;
  /** Additional props passed to the <img> element when src is provided. */
  imgProps?: Omit<
    ImgHTMLAttributes<HTMLImageElement>,
    "src" | "alt" | "width" | "height"
  >;
  /** Set to false when loading @winkfold/avatars/styles.css externally (recommended for strict CSP). */
  embedStyles?: boolean;
}

export interface StaticAvatarGroupItem {
  name: string;
  variant?: AvatarVariant;
  avatar?: AvatarId | (string & {});
  colors?: readonly string[] | PaletteName;
  title?: boolean | string;
  src?: string | null;
  alt?: string;
}

export interface StaticAvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  names: readonly (string | StaticAvatarGroupItem)[];
  max?: number;
  size?: number;
  overlap?: number;
  variant?: AvatarVariant;
  colors?: readonly string[] | PaletteName;
  shape?: AvatarShape;
  motion?: AvatarMotion;
  background?: string;
  embedStyles?: boolean;
  ringColor?: string;
  ringWidth?: number;
}

function shapeBorderRadius(shape: AvatarShape, size?: number | string): string {
  if (shape === "square") return "0px";
  if (shape === "squircle") {
    return typeof size === "number" ? `${Math.round(size * 0.24)}px` : "24%";
  }
  return "9999px";
}

export function createStaticAvatarComponent<
  P extends StaticAvatarProps = StaticAvatarProps,
>(
  pool: readonly CompiledAvatar[],
  displayName: string,
  profileReactionCss?: string
) {
  function WinkfoldServerAvatar(props: P) {
    const {
      name,
      variant,
      avatar,
      size = 40,
      colors,
      shape,
      square,
      motion = "auto",
      reaction,
      background,
      title = false,
      embedStyles = true,
      src,
      alt,
      imgProps,
      className,
      style,
      ...svgProps
    } = props as StaticAvatarProps;

    const reactId = useId();
    const resolvedShape = resolveShape(shape, square);

    if (src) {
      const resolvedAlt =
        alt ??
        (typeof title === "string"
          ? title
          : title === true
            ? (name?.trim() || "Avatar")
            : "");
      const imgStyle: CSSProperties = {
        display: "inline-block",
        flexShrink: 0,
        verticalAlign: "middle",
        width: size,
        height: size,
        objectFit: "cover",
        borderRadius: shapeBorderRadius(resolvedShape, size),
        ...style,
        ...imgProps?.style,
      };
      const combinedClass = [className, imgProps?.className]
        .filter(Boolean)
        .join(" ");

      return (
        <img
          {...imgProps}
          src={src}
          alt={resolvedAlt}
          width={typeof size === "number" ? size : undefined}
          height={typeof size === "number" ? size : undefined}
          className={combinedClass || undefined}
          style={imgStyle}
          data-wf-image="true"
          data-wf-shape={resolvedShape}
        />
      );
    }

    const activeReaction: ProfileReaction | null = reaction ?? null;
    const built = buildAvatarSvg(
      pool,
      {
        name,
        variant,
        avatar,
        size,
        colors,
        shape,
        square,
        motion,
        interactive: false,
        reaction: activeReaction,
        background,
        title,
        idPrefix: `wfs${reactId}`,
      },
      profileReactionCss,
      embedStyles
    );

    const titleTag = built.titleText
      ? `<title>${escapeXml(built.titleText)}</title>`
      : "";
    const styleTag = built.css ? `<style>${built.css}</style>` : "";
    const combinedClass = [built.rootClass, className].filter(Boolean).join(" ");
    const mergedStyle: CSSProperties = {
      display: "inline-block",
      flexShrink: 0,
      verticalAlign: "middle",
      ...style,
    };

    const dataAttrs: Record<string, string | undefined> = {
      ...built.dataAttributes,
      "data-wf-motion": motion,
      "data-pa-reaction":
        built.resolved.pack === "profiles" && activeReaction
          ? activeReaction
          : undefined,
    };

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={built.viewBox}
        width={size}
        height={size}
        fill="none"
        role={built.titleText ? "img" : undefined}
        aria-label={built.titleText || undefined}
        aria-hidden={built.titleText ? undefined : true}
        className={combinedClass || undefined}
        style={mergedStyle}
        {...dataAttrs}
        {...svgProps}
        dangerouslySetInnerHTML={{
          __html: `${titleTag}${styleTag}${built.innerMarkup}`,
        }}
      />
    );
  }

  WinkfoldServerAvatar.displayName = displayName;
  return WinkfoldServerAvatar;
}

export function createStaticAvatarGroupComponent(
  AvatarComp: ReturnType<typeof createStaticAvatarComponent>,
  displayName = "AvatarGroup"
) {
  function StaticAvatarGroup({
    names,
    max = 5,
    size = 36,
    overlap,
    variant,
    colors,
    shape = "circle",
    motion = "hover",
    background,
    embedStyles = true,
    ringColor = "var(--wf-ring, Canvas)",
    ringWidth = 2,
    className,
    style,
    ...rest
  }: StaticAvatarGroupProps) {
    const visibleCount = Math.max(1, max);
    const visible = names.slice(0, visibleCount);
    const overflow = Math.max(0, names.length - visible.length);
    const overlapPx = overlap ?? Math.round(size * 0.2);
    const radius = shapeBorderRadius(shape, size);

    const containerStyle: CSSProperties = {
      display: "inline-flex",
      alignItems: "center",
      position: "relative",
      isolation: "isolate",
      verticalAlign: "middle",
      ...style,
    };

    const frameStyle: CSSProperties = {
      display: "block",
      borderRadius: radius,
      boxShadow: ringWidth > 0 ? `0 0 0 ${ringWidth}px ${ringColor}` : undefined,
      overflow: shape === "auto" ? "visible" : "hidden",
    };

    const badgeStyle: CSSProperties = {
      display: "inline-grid",
      placeItems: "center",
      verticalAlign: "middle",
      whiteSpace: "nowrap",
      boxSizing: "border-box",
      marginInlineStart: Math.max(4, Math.round(size * 0.12)),
      height: Math.max(24, Math.round(size * 0.59)),
      minWidth: Math.max(26, Math.round(size * 0.72)),
      padding: "0 0.48em",
      border: "1px solid color-mix(in srgb, currentColor 12%, transparent)",
      borderRadius: 999,
      background:
        "var(--wf-overflow-bg, color-mix(in srgb, CanvasText 7%, Canvas))",
      color: "var(--wf-overflow-ink, CanvasText)",
      fontSize: Math.max(11, Math.round(size * 0.27)),
      fontWeight: 600,
      fontVariantNumeric: "tabular-nums",
      letterSpacing: "-0.02em",
      lineHeight: 1,
      userSelect: "none",
      fontFamily: "inherit",
    };

    return (
      <div
        role="group"
        aria-label={`${names.length} avatars`}
        className={className}
        style={containerStyle}
        data-wf-group="true"
        {...rest}
      >
        {visible.map((entry, index) => {
          const item = typeof entry === "string" ? { name: entry } : entry;
          return (
            <span
              key={`${item.name}-${index}`}
              style={{
                position: "relative",
                flex: "none",
                marginInlineStart: index ? -overlapPx : 0,
              }}
            >
              <AvatarComp
                name={item.name}
                variant={item.variant ?? variant}
                avatar={item.avatar}
                colors={item.colors ?? colors}
                size={size}
                shape={shape}
                motion={motion}
                background={background}
                embedStyles={embedStyles}
                src={item.src}
                alt={item.alt}
                title={item.title ?? item.name}
                style={frameStyle}
              />
            </span>
          );
        })}

        {overflow > 0 && (
          <span
            style={badgeStyle}
            role="img"
            aria-label={`${overflow} more members`}
            data-wf-overflow="true"
          >
            +{overflow}
          </span>
        )}
      </div>
    );
  }

  StaticAvatarGroup.displayName = displayName;
  return StaticAvatarGroup;
}
