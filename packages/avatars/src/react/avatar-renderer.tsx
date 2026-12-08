"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ImgHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type MutableRefObject,
  type PointerEvent,
  type Ref,
  type SVGProps,
  type SyntheticEvent,
} from "react";
import type { CompiledAvatar, ProfileReaction } from "../generated/types.js";
import {
  REACTION_CYCLE,
  REACTION_DURATIONS_MS,
  applyPointerTracking,
  buildAvatarSvg,
  escapeXml,
  resetPointerTracking,
  resolveAltText,
  resolveShape,
  shapeBorderRadius,
  type AvatarBaseOptions,
} from "../engine.js";
import { BASE_AVATAR_STYLE } from "./shared.js";
import { useDeduplicatedAvatarStyle, useIsHydrated } from "./style-registry.js";

export interface AvatarProps
  extends Omit<SVGProps<SVGSVGElement>, "name" | "color" | "children" | "title" | "width" | "height">,
    Omit<AvatarBaseOptions, "idPrefix"> {
  src?: string | null;
  alt?: string;
  imgProps?: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "width" | "height">;
  onImageError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onReaction?: (reaction: ProfileReaction) => void;
  embedStyles?: boolean | "inline";
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === "function") ref(value);
  else (ref as MutableRefObject<T | null>).current = value;
}

export function createAvatarComponent<P extends AvatarProps = AvatarProps>(
  pool: readonly CompiledAvatar[],
  displayName: string,
  profileReactionCss?: string
) {
  const AvatarComponent = forwardRef<SVGSVGElement, P>(function WinkfoldAvatar(props, forwardedRef) {
    const {
      name, variant, avatar, size = 40, colors, shape, square,
      motion = "auto", interactive = false, reaction, background, title = false,
      embedStyles = true, src, alt, imgProps, onImageError, onReaction,
      className, style, onPointerMove, onPointerEnter, onPointerLeave,
      onClick, onKeyDown, onKeyUp, ...svgProps
    } = props as AvatarProps;

    const reactId = useId();
    const isHydrated = useIsHydrated();
    const svgRef = useRef<SVGSVGElement | null>(null);
    const cachedRectRef = useRef<DOMRect | null>(null);
    const reactionTimerRef = useRef<number | undefined>(undefined);
    const popTimerRef = useRef<number | undefined>(undefined);
    const cycleIndexRef = useRef(0);
    const [localReaction, setLocalReaction] = useState<ProfileReaction | null>(null);
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    const showImage = Boolean(src) && failedSrc !== src;
    const isControlledReaction = reaction !== undefined;
    const activeReaction = isControlledReaction ? reaction : localReaction;
    const needsReactionCss = interactive || Boolean(activeReaction);
    const wantsCss = embedStyles !== false;

    const built = useMemo(
      () =>
        buildAvatarSvg(
          pool,
          {
            name, variant, avatar, size, colors, shape, square, motion, interactive,
            reaction: needsReactionCss ? "delight" : null,
            background, title, idPrefix: `wf${reactId}`,
          },
          profileReactionCss,
          wantsCss
        ),
      [name, variant, avatar, size, colors, shape, square, motion, interactive, needsReactionCss, background, title, wantsCss, reactId]
    );

    const pack = built.resolved.pack;
    const tracksPointer = interactive && (pack === "blocks" || pack === "doodles" || pack === "bloom");
    useDeduplicatedAvatarStyle(
      !showImage && embedStyles === true && isHydrated && Boolean(built.css),
      `${built.resolved.id}|${motion}|${interactive ? 1 : 0}|${needsReactionCss ? 1 : 0}`,
      built.css
    );

    const inlineCss = embedStyles === "inline" || (embedStyles === true && !isHydrated) ? built.css : "";
    const innerHtml = useMemo(() => {
      const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
      const styleTag = inlineCss ? `<style>${inlineCss}</style>` : "";
      return { __html: `${titleTag}${styleTag}${built.innerMarkup}` };
    }, [built.titleText, inlineCss, built.innerMarkup]);

    useEffect(() => () => {
      window.clearTimeout(reactionTimerRef.current);
      window.clearTimeout(popTimerRef.current);
    }, []);

    const triggerProfileReaction = useCallback((next: ProfileReaction) => {
      window.clearTimeout(reactionTimerRef.current);
      setLocalReaction(null);
      window.requestAnimationFrame(() => {
        setLocalReaction(next);
        onReaction?.(next);
        reactionTimerRef.current = window.setTimeout(() => setLocalReaction(null), REACTION_DURATIONS_MS[next]);
      });
    }, [onReaction]);

    const triggerPop = useCallback(() => {
      const el = svgRef.current;
      if (!el) return;
      window.clearTimeout(popTimerRef.current);
      el.removeAttribute("data-wf-pop");
      void el.getBoundingClientRect();
      el.setAttribute("data-wf-pop", "true");
      popTimerRef.current = window.setTimeout(() => el.removeAttribute("data-wf-pop"), 350);
    }, []);

    const handleRef = useCallback((node: SVGSVGElement | null) => {
      svgRef.current = node;
      assignRef(forwardedRef, node);
    }, [forwardedRef]);

    const handlePointerEnter = useCallback((event: PointerEvent<SVGSVGElement>) => {
      if (tracksPointer && svgRef.current) cachedRectRef.current = svgRef.current.getBoundingClientRect();
      if (interactive && pack === "profiles" && !isControlledReaction && event.pointerType === "mouse" && !localReaction) {
        triggerProfileReaction("delight");
      }
      onPointerEnter?.(event);
    }, [tracksPointer, interactive, pack, isControlledReaction, localReaction, triggerProfileReaction, onPointerEnter]);

    const handlePointerMove = useCallback((event: PointerEvent<SVGSVGElement>) => {
      if (tracksPointer && svgRef.current) {
        applyPointerTracking(svgRef.current, pack, event.clientX, event.clientY, cachedRectRef.current ?? undefined);
      }
      onPointerMove?.(event);
    }, [tracksPointer, pack, onPointerMove]);

    const handlePointerLeave = useCallback((event: PointerEvent<SVGSVGElement>) => {
      cachedRectRef.current = null;
      if (tracksPointer && svgRef.current) resetPointerTracking(svgRef.current, pack);
      onPointerLeave?.(event);
    }, [tracksPointer, pack, onPointerLeave]);

    const handleClick = useCallback((event: MouseEvent<SVGSVGElement>) => {
      if (interactive) {
        if (pack === "profiles" && !isControlledReaction) {
          triggerProfileReaction(REACTION_CYCLE[cycleIndexRef.current++ % REACTION_CYCLE.length]);
        } else if (tracksPointer) {
          triggerPop();
        }
      }
      onClick?.(event);
    }, [interactive, pack, isControlledReaction, tracksPointer, triggerProfileReaction, triggerPop, onClick]);

    const handleKeyDown = useCallback((event: KeyboardEvent<SVGSVGElement>) => {
      if (interactive && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        if (event.key === "Enter" && !event.repeat) {
          event.currentTarget.dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
        }
      }
      onKeyDown?.(event);
    }, [interactive, onKeyDown]);

    const handleKeyUp = useCallback((event: KeyboardEvent<SVGSVGElement>) => {
      if (interactive && event.key === " ") {
        event.preventDefault();
        event.currentTarget.dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
      }
      onKeyUp?.(event);
    }, [interactive, onKeyUp]);

    const handleImgError = useCallback((event: SyntheticEvent<HTMLImageElement>) => {
      if (src) setFailedSrc(src);
      imgProps?.onError?.(event);
      onImageError?.(event);
    }, [src, imgProps, onImageError]);

    if (showImage && src) {
      const resolvedShape = resolveShape(shape, square);
      return (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          {...imgProps}
          src={src}
          alt={resolveAltText(alt, title, name?.trim() || built.resolved.name)}
          width={typeof size === "number" ? size : undefined}
          height={typeof size === "number" ? size : undefined}
          className={[className, imgProps?.className].filter(Boolean).join(" ") || undefined}
          style={{
            ...BASE_AVATAR_STYLE,
            width: size,
            height: size,
            objectFit: "cover",
            borderRadius: shapeBorderRadius(resolvedShape, size),
            cursor: interactive ? "pointer" : undefined,
            ...style,
            ...imgProps?.style,
          }}
          data-wf-image="true"
          data-wf-shape={resolvedShape}
          onError={handleImgError}
        />
      );
    }

    const accessibleLabel = svgProps["aria-label"] ?? (built.titleText || (interactive ? built.resolved.name : undefined));
    return (
      <svg
        ref={handleRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={built.viewBox}
        width={size}
        height={size}
        fill="none"
        {...built.dataAttributes}
        data-wf-motion={motion}
        data-pa-reaction={pack === "profiles" && activeReaction ? activeReaction : undefined}
        {...svgProps}
        role={svgProps.role ?? (interactive ? "button" : built.titleText ? "img" : undefined)}
        tabIndex={svgProps.tabIndex ?? (interactive ? 0 : undefined)}
        aria-label={accessibleLabel}
        aria-hidden={svgProps["aria-hidden"] ?? (interactive || accessibleLabel ? undefined : true)}
        className={[built.rootClass, className].filter(Boolean).join(" ") || undefined}
        style={{ ...BASE_AVATAR_STYLE, cursor: interactive ? "pointer" : undefined, ...style } as CSSProperties}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        dangerouslySetInnerHTML={innerHtml}
      />
    );
  });

  AvatarComponent.displayName = displayName;
  return AvatarComponent;
}
