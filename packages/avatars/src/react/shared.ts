import type { CSSProperties } from "react";
import type { AvatarShape } from "../generated/types.js";
import { shapeBorderRadius } from "../engine.js";

export const BASE_AVATAR_STYLE: CSSProperties = {
  display: "inline-block",
  flexShrink: 0,
  verticalAlign: "middle",
};

export function buildGroupLayout(
  shape: AvatarShape,
  size: number,
  ringWidth: number,
  ringColor: string,
  style?: CSSProperties
) {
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
    borderRadius: shapeBorderRadius(shape, size),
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
    background: "var(--wf-overflow-bg, color-mix(in srgb, CanvasText 7%, Canvas))",
    color: "var(--wf-overflow-ink, CanvasText)",
    fontSize: Math.max(11, Math.round(size * 0.27)),
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "-0.02em",
    lineHeight: 1,
    userSelect: "none",
    fontFamily: "inherit",
  };
  return { containerStyle, frameStyle, badgeStyle };
}
