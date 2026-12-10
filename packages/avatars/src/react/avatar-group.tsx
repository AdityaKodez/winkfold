"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { CompiledAvatar } from "../generated/types.js";
import type { createAvatarComponent } from "./avatar-renderer.js";
import { buildGroupLayout, buildStableKeys } from "./shared.js";
import type { StaticAvatarGroupItem, StaticAvatarGroupProps } from "./static-avatar.js";
import { useDeduplicatedAvatarStyle, useIsHydrated } from "./style-registry.js";

export type AvatarGroupItem = StaticAvatarGroupItem;

export interface AvatarGroupProps extends Omit<StaticAvatarGroupProps, "embedStyles"> {
  embedStyles?: boolean | "inline";
  interactive?: boolean;
  onMemberClick?: (item: AvatarGroupItem, index: number) => void;
}

const MEMBER_STYLES =
  `[data-wf-member]:focus-within{z-index:1}` +
  `[data-wf-member]>svg:focus-visible{outline:2px solid currentColor;outline-offset:3px}` +
  `@media(hover:hover)and (pointer:fine){[data-wf-member]:hover{z-index:1}}` +
  `@media(hover:hover)and (pointer:fine)and (prefers-reduced-motion:no-preference){[data-wf-member][data-lift]>svg,[data-wf-member][data-lift]>img{transition:translate 160ms cubic-bezier(.23,1,.32,1)}[data-wf-member][data-lift]:hover>svg,[data-wf-member][data-lift]:hover>img{translate:0 -2px}}` +
  `@media(prefers-reduced-motion:no-preference){[data-wf-overflow-panel]{transform-origin:top right;transition:opacity 160ms cubic-bezier(.23,1,.32,1),transform 170ms cubic-bezier(.23,1,.32,1)}@starting-style{[data-wf-overflow-panel]:not([hidden]){opacity:0;transform:translateY(-4px) scale(.96)}}[data-wf-overflow-btn]{transition:transform 160ms cubic-bezier(.23,1,.32,1)}[data-wf-overflow-btn]:active{transform:scale(.97);transition-duration:90ms}}`;

const PANEL_STYLE: CSSProperties = {
  position: "absolute",
  insetInlineEnd: 0,
  top: "calc(100% + 8px)",
  zIndex: 2,
  width: "max-content",
  maxWidth: "min(100%, 16rem)",
  maxHeight: "10rem",
  overflowY: "auto",
  boxSizing: "border-box",
  margin: 0,
  padding: "6px 10px",
  listStyle: "none",
  borderRadius: 10,
  border: "1px solid color-mix(in srgb, currentColor 16%, transparent)",
  background: "Canvas",
  color: "CanvasText",
  boxShadow: "0 4px 16px #0002",
  fontSize: 13,
  lineHeight: 1.5,
  textAlign: "start",
  overflowWrap: "anywhere",
};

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
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  const overflowLabels = useMemo(
    () => (open ? names.slice(-count).map((entry) => (typeof entry === "string" ? entry : entry.name)) : []),
    [open, names, count]
  );
  const overflowKeys = useMemo(() => buildStableKeys(overflowLabels, (label) => label), [overflowLabels]);
  const triggerStyle = useMemo<CSSProperties>(() => ({ ...badgeStyle, cursor: "pointer" }), [badgeStyle]);

  return (
    <span
      ref={wrapper}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.stopPropagation();
          trigger.current?.focus();
          setOpen(false);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        style={triggerStyle}
        data-wf-overflow="true"
        data-wf-overflow-btn="true"
        aria-label={`${count} more members`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        +{count}
      </button>
      <ul id={panelId} hidden={!open} data-wf-overflow-panel="true" aria-label="More members" tabIndex={open ? 0 : undefined} style={PANEL_STYLE}>
        {overflowLabels.map((label, idx) => (
          <li key={overflowKeys[idx]} style={{ paddingBlock: 2 }}>
            {label}
          </li>
        ))}
      </ul>
    </span>
  );
}

export function createAvatarGroupComponent<P extends AvatarGroupProps = AvatarGroupProps>(
  pool: readonly CompiledAvatar[],
  AvatarComp: ReturnType<typeof createAvatarComponent>,
  displayName = "AvatarGroup"
) {
  function AvatarGroup({
    names, max = 5, size = 36, overlap, variant, colors, shape = "circle",
    motion = "hover", background, embedStyles = true, interactive = false,
    onMemberClick, ringColor = "var(--wf-ring, Canvas)", ringWidth = 2,
    className, style, ...rest
  }: P) {
    const hydrated = useIsHydrated();
    useDeduplicatedAvatarStyle(interactive, "wf-group-member", MEMBER_STYLES);
    const visible = useMemo(
      () => names.slice(0, Math.max(1, max)).map((entry) => (typeof entry === "string" ? { name: entry } : entry)),
      [names, max]
    );
    const visibleKeys = useMemo(
      () => buildStableKeys(visible, (item) => `${item.name}:${item.avatar ?? ""}`),
      [visible]
    );
    const overflow = Math.max(0, names.length - visible.length);
    const overlapPx = overlap ?? Math.round(size * 0.2);
    const { containerStyle, frameStyle, badgeStyle } = useMemo(
      () => buildGroupLayout(shape, size, ringWidth, ringColor, style),
      [shape, size, ringWidth, ringColor, style]
    );
    void pool;

    return (
      <div role="group" aria-label={`${names.length} avatars`} className={className} style={containerStyle} data-wf-group="true" {...rest}>
        {interactive && !hydrated && <style>{MEMBER_STYLES}</style>}
        {visible.map((item, index) => (
          <span
            key={visibleKeys[index]}
            data-wf-member={interactive ? "" : undefined}
            data-lift={interactive && motion !== "off" ? "" : undefined}
            style={{ position: "relative", flex: "none", marginInlineStart: index ? -overlapPx : 0 }}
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
              onClick={onMemberClick ? () => onMemberClick(item, index) : undefined}
            />
          </span>
        ))}
        {overflow > 0 &&
          (interactive ? (
            <OverflowDisclosure names={names} count={overflow} badgeStyle={badgeStyle} />
          ) : (
            <span style={badgeStyle} role="img" aria-label={`${overflow} more members`} data-wf-overflow="true">+{overflow}</span>
          ))}
      </div>
    );
  }

  AvatarGroup.displayName = displayName;
  return AvatarGroup;
}
