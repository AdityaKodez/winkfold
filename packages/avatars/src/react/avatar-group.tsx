"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
} from "react";
import type {
  AvatarId,
  AvatarMotion,
  AvatarShape,
  AvatarVariant,
  CompiledAvatar,
} from "../generated/types.js";
import type { PaletteName } from "../palettes.js";
import { createAvatarComponent } from "./avatar-renderer.js";

export interface AvatarGroupItem {
  name: string;
  variant?: AvatarVariant;
  avatar?: AvatarId | (string & {});
  colors?: readonly string[] | PaletteName;
  title?: boolean | string;
  src?: string | null;
  alt?: string;
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** List of user names (or per-item config objects) to render as a stack. */
  names: readonly (string | AvatarGroupItem)[];
  /** Maximum visible avatars before collapsing the rest into a +N badge. Defaults to 5. */
  max?: number;
  /** Pixel diameter/width of each avatar. Defaults to 36. */
  size?: number;
  /** Overlap spacing in pixels. Defaults to 20% of size. */
  overlap?: number;
  /** Shared illustrated style pack across the group. */
  variant?: AvatarVariant;
  /** Shared color palette across the group. */
  colors?: readonly string[] | PaletteName;
  /** Shared framing shape. Defaults to "circle" for crisp overlapping stacks. */
  shape?: AvatarShape;
  /** Shared motion mode. Defaults to "hover" so avatar stacks stay calm until inspected. */
  motion?: AvatarMotion;
  /** Optional shared backdrop color behind each avatar. */
  background?: string;
  /** Controls CSS embedding passed through to each Avatar. */
  embedStyles?: boolean | "inline";
  /** Enable avatar reactions and let users inspect the overflow members. */
  interactive?: boolean;
  /** Fired when an avatar in the group is clicked. */
  onMemberClick?: (item: AvatarGroupItem, index: number) => void;
  /** Ring color separating overlapping avatars. Defaults to the canvas color. */
  ringColor?: string;
  /** Ring width in pixels. Defaults to 2. */
  ringWidth?: number;
}

function shapeRadius(shape: AvatarShape, size: number): string {
  if (shape === "square") return "0px";
  if (shape === "squircle") return `${Math.round(size * 0.24)}px`;
  return "9999px";
}

const memberStyles = `
  [data-wf-member]:focus-within { z-index: 1 }
  [data-wf-member] > svg:focus-visible { outline: 2px solid currentColor; outline-offset: 3px }
  @media (hover: hover) {
    [data-wf-member]:hover { z-index: 1 }
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    [data-wf-member][data-lift] > svg,
    [data-wf-member][data-lift] > img { transition: translate 140ms ease-out }
    [data-wf-member][data-lift]:hover > svg,
    [data-wf-member][data-lift]:hover > img { translate: 0 -2px }
  }
`;

function OverflowDisclosure({
  names,
  count,
  badgeStyle,
}: {
  names: AvatarGroupProps["names"];
  count: number;
  badgeStyle: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapper = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !wrapper.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <span
      ref={wrapper}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          trigger.current?.focus();
          setOpen(false);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        style={{ ...badgeStyle, cursor: "pointer" }}
        data-wf-overflow="true"
        aria-label={`${count} more members`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        +{count}
      </button>
      <span
        id={panelId}
        hidden={!open}
        role="list"
        aria-label="More members"
        tabIndex={open ? 0 : undefined}
        style={{
          position: "absolute",
          insetInlineEnd: 0,
          top: "calc(100% + 8px)",
          zIndex: 2,
          width: "max-content",
          maxWidth: "min(100%, 16rem)",
          maxHeight: "10rem",
          overflowY: "auto",
          boxSizing: "border-box",
          padding: "6px 10px",
          borderRadius: 10,
          border: "1px solid color-mix(in srgb, currentColor 16%, transparent)",
          background: "Canvas",
          color: "CanvasText",
          boxShadow: "0 4px 16px #0002",
          fontSize: 13,
          lineHeight: 1.5,
          textAlign: "start",
          overflowWrap: "anywhere",
        }}
      >
        {open &&
          names.slice(-count).map((entry, index) => (
            <span
              key={index}
              role="listitem"
              style={{ display: "block", paddingBlock: 2 }}
            >
              {typeof entry === "string" ? entry : entry.name}
            </span>
          ))}
      </span>
    </span>
  );
}

export function createAvatarGroupComponent<
  P extends AvatarGroupProps = AvatarGroupProps,
>(
  pool: readonly CompiledAvatar[],
  AvatarComp: ReturnType<typeof createAvatarComponent>,
  displayName = "AvatarGroup"
) {
  function AvatarGroup({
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
    interactive = false,
    onMemberClick,
    ringColor = "var(--wf-ring, Canvas)",
    ringWidth = 2,
    className,
    style,
    ...rest
  }: P) {
    const visibleCount = Math.max(1, max);
    const visible = names.slice(0, visibleCount);
    const overflow = Math.max(0, names.length - visible.length);
    const overlapPx = overlap ?? Math.round(size * 0.2);
    const radius = shapeRadius(shape, size);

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

    void pool;

    return (
      <div
        role="group"
        aria-label={`${names.length} avatars`}
        className={className}
        style={containerStyle}
        data-wf-group="true"
        {...rest}
      >
        {interactive && <style>{memberStyles}</style>}
        {visible.map((entry, index) => {
          const item: AvatarGroupItem =
            typeof entry === "string" ? { name: entry } : entry;
          return (
            <span
              key={`${item.name}-${index}`}
              data-wf-member={interactive ? "" : undefined}
              data-lift={interactive && motion !== "off" ? "" : undefined}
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
                interactive={interactive}
                title={item.title ?? item.name}
                style={frameStyle}
                onClick={
                  onMemberClick ? () => onMemberClick(item, index) : undefined
                }
              />
            </span>
          );
        })}

        {overflow > 0 &&
          (interactive ? (
            <OverflowDisclosure
              names={names}
              count={overflow}
              badgeStyle={badgeStyle}
            />
          ) : (
            <span
              style={badgeStyle}
              role="img"
              aria-label={`${overflow} more members`}
              data-wf-overflow="true"
            >
              +{overflow}
            </span>
          ))}
      </div>
    );
  }

  AvatarGroup.displayName = displayName;
  return AvatarGroup;
}
