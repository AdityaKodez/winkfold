"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { GROUP_MEMBER_STYLES, groupAvatarOverrides } from "../engine.js";
import type { CompiledAvatar } from "../generated/types.js";
import type { createAvatarComponent } from "./avatar-renderer.js";
import { useWinkfoldConfig } from "./config.js";
import { buildGroupLayout, buildStableKeys } from "./shared.js";
import type { StaticAvatarGroupItem, StaticAvatarGroupProps } from "./static-avatar.js";
import { useDeduplicatedAvatarStyle, useStyleHydration } from "./style-registry.js";

export type AvatarGroupItem = StaticAvatarGroupItem;

export interface AvatarGroupProps extends Omit<StaticAvatarGroupProps, "embedStyles"> {
  embedStyles?: boolean | "inline";
  interactive?: boolean;
  /** Include photos in interactive member activation. Off for compatibility with 2.5.0. */
  interactivePhotos?: boolean;
  onMemberClick?: (item: AvatarGroupItem, index: number) => void;
}

const TOOLTIP_STYLE: CSSProperties = {
  position: "absolute", bottom: "calc(100% + 12px)", zIndex: 3, pointerEvents: "none",
  translate: "-50% 0", transformOrigin: "bottom", width: "max-content",
  maxWidth: "min(16rem, calc(100vw - 24px))", boxSizing: "border-box", overflowWrap: "anywhere",
  padding: "5px 9px", borderRadius: 8, textAlign: "center", fontSize: 12, fontWeight: 650, lineHeight: 1.3,
  background: "var(--wf-tooltip-bg, CanvasText)", color: "var(--wf-tooltip-ink, Canvas)",
};

const TIP_STYLE: CSSProperties = {
  position: "absolute", bottom: -3, left: "var(--wf-tip)", width: 7, height: 7,
  borderRadius: 1.5, background: "inherit", transform: "translateX(-50%) rotate(45deg)",
};

// Keep the label outside the scrolling row so it can float above the faces.
function showName(tip: HTMLSpanElement | null, member: HTMLSpanElement, label: string) {
  if (!tip?.parentElement || !tip.firstElementChild || !member.firstElementChild || !label) return;
  const bounds = member.firstElementChild.getBoundingClientRect();
  const center = bounds.left + bounds.width / 2;
  tip.firstElementChild.textContent = label;
  const inset = tip.offsetWidth / 2 + 8;
  const left = Math.max(inset, Math.min(center, member.ownerDocument.documentElement.clientWidth - inset));
  tip.style.left = `${left - tip.parentElement.getBoundingClientRect().left}px`;
  tip.style.setProperty("--wf-tip", `calc(50% + ${center - left}px)`);
  tip.setAttribute("data-show", "");
}

export function createAvatarGroupComponent<P extends AvatarGroupProps = AvatarGroupProps>(
  pool: readonly CompiledAvatar[],
  AvatarComp: ReturnType<typeof createAvatarComponent>,
  displayName = "AvatarGroup"
) {
  function AvatarGroup({
    names, avoidDuplicates = false, max = 5, size = 36, overlap, variant, collection, colors, season, shape = "circle",
    motion = "hover", background, embedStyles, nonce, interactive = false,
    onMemberClick, interactivePhotos = false, ringColor = "var(--wf-ring, Canvas)", ringWidth = 2,
    className, style, onKeyDown, ...rest
  }: P) {
    const config = useWinkfoldConfig();
    const resolvedEmbedStyles = embedStyles ?? config.embedStyles ?? true;
    const resolvedNonce = nonce ?? config.nonce;
    const deduplicateGroupStyle = interactive && resolvedEmbedStyles === true;
    const hydrated = useStyleHydration(deduplicateGroupStyle);
    useDeduplicatedAvatarStyle(
      deduplicateGroupStyle && hydrated,
      "wf-group-member",
      GROUP_MEMBER_STYLES,
      resolvedNonce
    );
    const emitInlineGroupStyle = interactive && (resolvedEmbedStyles === "inline" || (resolvedEmbedStyles === true && !hydrated));
    const [phase, setPhase] = useState<"closed" | "open" | "keyboard" | "closing">("closed");
    const trackId = useId();
    const track = useRef<HTMLSpanElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const tooltip = useRef<HTMLSpanElement>(null);
    const initialCount = Math.min(names.length, Math.max(1, Math.floor(max) || 1));
    const overflow = names.length - initialCount;
    const hasMore = interactive && overflow > 0;
    const expanded = hasMore && (phase === "open" || phase === "keyboard");
    const count = hasMore && phase !== "closed" ? names.length : initialCount;
    const visible = useMemo(
      () => names.slice(0, count).map((entry) => (typeof entry === "string" ? { name: entry } : entry)),
      [names, count]
    );
    const overrides = useMemo(() => {
      if (!avoidDuplicates) return;
      const initial = visible.length > initialCount
        ? groupAvatarOverrides(pool, visible.slice(0, initialCount), variant, colors, collection)
        : undefined;
      return groupAvatarOverrides(pool, visible, variant, colors, collection, initial);
    }, [avoidDuplicates, visible, initialCount, variant, colors, collection]);
    const visibleKeys = useMemo(
      () => buildStableKeys(visible, (item) => `${item.name}:${item.avatar ?? ""}`),
      [visible]
    );
    const overlapPx = overlap ?? Math.round(size * 0.2);
    // Let the stack tighten a little before scrolling, without shrinking the artwork.
    const minWidth = Math.min(size, Math.max(size * 0.75, overlapPx + size / 2));
    const pad = ringWidth + 8;
    const { containerStyle, frameStyle, badgeStyle } = useMemo(
      () => buildGroupLayout(shape, size, ringWidth, ringColor, style),
      [shape, size, ringWidth, ringColor, style]
    );

    function hideName() {
      tooltip.current?.removeAttribute("data-show");
    }

    useEffect(() => {
      const row = track.current;
      if (phase === "closing") {
        // Remove the extra SVGs after the reverse slide, or immediately with reduced motion.
        const animations = row?.querySelector("[data-wf-extra]")?.getAnimations?.() ?? [];
        let cancelled = false;
        Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
          if (!cancelled) setPhase("closed");
        });
        return () => { cancelled = true; };
      }
      if (expanded && phase === "keyboard") {
        row?.querySelector<SVGSVGElement | HTMLImageElement>('[data-wf-extra] > [tabindex="0"]')?.focus();
      }
    }, [expanded, phase]);

    const members = visible.map((item, index) => {
      const extra = index >= initialCount;
      const label = (typeof item.title === "string" && item.title.trim()) || item.name;
      const tabIndex = extra && !expanded ? -1 : undefined;
      const handleClick = onMemberClick ? () => onMemberClick(item, index) : undefined;
      return (
        <span
          key={visibleKeys[index]}
          data-wf-member={interactive ? "" : undefined}
          data-wf-extra={extra ? "" : undefined}
          style={{
            position: "relative", flex: interactive && index < count - 1 ? "0 1 auto" : "none",
            minWidth: interactive ? minWidth : undefined,
            marginInlineStart: extra ? undefined : index ? -overlapPx : 0,
          }}
          onPointerEnter={interactive ? e => {
            if (e.pointerType !== "touch") showName(tooltip.current, e.currentTarget, label);
          } : undefined}
          onPointerLeave={interactive ? hideName : undefined}
          onFocus={interactive ? e => {
            if (e.target.matches(":focus-visible")) showName(tooltip.current, e.currentTarget, label);
          } : undefined}
          onBlur={interactive ? hideName : undefined}
        >
          <AvatarComp
            tabIndex={tabIndex}
            name={item.name}
            variant={item.variant ?? variant}
            collection={item.collection ?? collection}
            avatar={overrides?.[index] ?? item.avatar}
            colors={item.colors ?? colors}
            season={item.season ?? season}
            size={size}
            shape={shape}
            motion={motion}
            background={background}
            embedStyles={resolvedEmbedStyles}
            nonce={resolvedNonce}
            src={item.src}
            interactivePhoto={interactivePhotos}
            imgProps={interactive && interactivePhotos && item.src ? { tabIndex, onClick: handleClick } : undefined}
            alt={item.alt ?? (interactive ? label : undefined)}
            interactive={interactive}
            title={interactive ? false : item.title ?? item.name}
            aria-label={interactive ? label : undefined}
            style={frameStyle}
            onClick={handleClick}
          />
        </span>
      );
    });
    return (
      <div
        role="group" aria-label={`${names.length} avatars`} className={className}
        style={interactive ? { maxWidth: "100%", minWidth: 0, ...containerStyle } : containerStyle}
        data-wf-group="true" {...rest}
        onKeyDown={event => {
          onKeyDown?.(event);
          if (event.defaultPrevented || event.key !== "Escape") return;
          hideName();
          if (expanded) {
            event.stopPropagation();
            trigger.current?.focus();
            setPhase("closing");
          }
        }}
      >
        {emitInlineGroupStyle && <style nonce={resolvedNonce}>{GROUP_MEMBER_STYLES}</style>}
        {interactive ? (
          <span
            id={trackId} ref={track} data-wf-track=""
            data-wf-closing={phase === "closing" ? "" : undefined}
            data-wf-slide={motion === "off" ? undefined : phase === "keyboard" ? "instant" : ""}
            style={{
              display: "flex", alignItems: "center", minWidth: 0, overflowX: "auto",
              scrollbarWidth: "none", padding: pad, margin: -pad,
              "--wf-overlap": `${-overlapPx}px`, "--wf-fold": `${-size}px`,
            } as CSSProperties}
            onScroll={hideName}
          >{members}</span>
        ) : members}
        {overflow > 0 &&
          (interactive ? (
            <button
              ref={trigger} type="button" data-wf-overflow="true" data-wf-overflow-btn="true"
              style={{ ...badgeStyle, position: "relative", flex: "none", cursor: "pointer" }}
              aria-label={expanded ? "Show fewer members" : `${overflow} more members`}
              aria-expanded={expanded}
              aria-controls={trackId}
              onClick={event => {
                hideName();
                setPhase(expanded ? "closing" : event.detail === 0 ? "keyboard" : "open");
              }}
            >
              <span style={{ opacity: expanded ? 0 : 1 }}>+{overflow}</span>
              <span style={{
                position: "absolute", fontSize: "1.55em", lineHeight: 1, opacity: expanded ? 1 : 0,
                transform: expanded ? "none" : "rotate(-65deg) scale(.78)",
              }}>×</span>
            </button>
          ) : (
            <span style={badgeStyle} role="img" aria-label={`${overflow} more members`} data-wf-overflow="true">+{overflow}</span>
          ))}
        {interactive && (
          <span ref={tooltip} data-wf-tooltip="" role="tooltip" aria-hidden="true" style={TOOLTIP_STYLE}>
            <span /><span style={TIP_STYLE} />
          </span>
        )}
      </div>
    );
  }

  AvatarGroup.displayName = displayName;
  return AvatarGroup;
}
