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
import type {
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  ProfileReaction,
} from "../generated/types.js";
import {
  buildAvatarSvg,
  escapeXml,
  resolveShape,
  type AvatarBaseOptions,
} from "../engine.js";
import {
  useDeduplicatedAvatarStyle,
  useIsHydrated,
} from "./style-registry.js";

const REACTION_CYCLE: readonly ProfileReaction[] = [
  "delight",
  "curious",
  "sleepy",
];

const REACTION_DURATIONS_MS: Record<ProfileReaction, number> = {
  delight: 1020,
  curious: 1140,
  sleepy: 1560,
};

export interface AvatarProps
  extends Omit<
      SVGProps<SVGSVGElement>,
      "name" | "color" | "children" | "title" | "width" | "height"
    >,
    Omit<AvatarBaseOptions, "idPrefix"> {
  /** Optional photo URL. Falls back seamlessly to the Winkfold SVG if absent or if loading fails. */
  src?: string | null;
  /** Accessible alt text when rendering src. */
  alt?: string;
  /** Additional attributes passed to the <img> element when src is active. */
  imgProps?: Omit<
    ImgHTMLAttributes<HTMLImageElement>,
    "src" | "alt" | "width" | "height"
  >;
  /** Fired if the src image fails to load and the avatar falls back to SVG. */
  onImageError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  /** Fired when an interactive profile avatar triggers a reaction. */
  onReaction?: (reaction: ProfileReaction) => void;
  /**
   * Controls CSS injection:
   * - true (default): inline on SSR, deduplicated into a shared <style> in the browser.
   * - "inline": always embed <style> inside each <svg>.
   * - false: omit styles (use when loading @winkfold/avatars/styles.css externally).
   */
  embedStyles?: boolean | "inline";
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as MutableRefObject<T | null>).current = value;
  }
}

function shapeBorderRadius(shape: AvatarShape, size: number | string): string {
  if (shape === "square") return "0px";
  if (shape === "squircle") {
    return typeof size === "number" ? `${Math.round(size * 0.24)}px` : "24%";
  }
  return "9999px";
}

export function createAvatarComponent<P extends AvatarProps = AvatarProps>(
  pool: readonly CompiledAvatar[],
  displayName: string,
  profileReactionCss?: string
) {
  const AvatarComponent = forwardRef<SVGSVGElement, P>(
    function WinkfoldAvatar(props, forwardedRef) {
      const {
        name,
        variant,
        avatar,
        size = 40,
        colors,
        shape,
        square,
        motion = "auto",
        interactive = false,
        reaction,
        background,
        title = false,
        embedStyles = true,
        src,
        alt,
        imgProps,
        onImageError,
        onReaction,
        className,
        style,
        onPointerMove,
        onPointerEnter,
        onPointerLeave,
        onClick,
        onKeyDown,
        onKeyUp,
        ...svgProps
      } = props as AvatarProps;

      const reactId = useId();
      const isHydrated = useIsHydrated();
      const svgRef = useRef<SVGSVGElement | null>(null);
      const reactionTimerRef = useRef<number | undefined>(undefined);
      const popTimerRef = useRef<number | undefined>(undefined);
      const cycleIndexRef = useRef(0);
      const [localReaction, setLocalReaction] =
        useState<ProfileReaction | null>(null);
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
              name,
              variant,
              avatar,
              size,
              colors,
              shape,
              square,
              motion,
              interactive,
              reaction: needsReactionCss ? "delight" : null,
              background,
              title,
              idPrefix: `wf${reactId}`,
            },
            profileReactionCss,
            wantsCss
          ),
        [
          name,
          variant,
          avatar,
          size,
          colors,
          shape,
          square,
          motion,
          interactive,
          needsReactionCss,
          background,
          title,
          wantsCss,
          reactId,
        ]
      );

      const pack = built.resolved.pack;
      const useSharedHeadSheet =
        !showImage && embedStyles === true && isHydrated && Boolean(built.css);
      const styleKey = `${built.resolved.id}|${motion}|${interactive ? 1 : 0}|${needsReactionCss ? 1 : 0}`;

      useDeduplicatedAvatarStyle(useSharedHeadSheet, styleKey, built.css);

      const inlineCss =
        embedStyles === "inline" || (embedStyles === true && !isHydrated)
          ? built.css
          : "";

      const innerHtml = useMemo(() => {
        const titleTag = built.titleText
          ? `<title>${escapeXml(built.titleText)}</title>`
          : "";
        const styleTag = inlineCss ? `<style>${inlineCss}</style>` : "";
        return { __html: `${titleTag}${styleTag}${built.innerMarkup}` };
      }, [built.titleText, inlineCss, built.innerMarkup]);

      useEffect(() => {
        return () => {
          if (typeof window !== "undefined") {
            window.clearTimeout(reactionTimerRef.current);
            window.clearTimeout(popTimerRef.current);
          }
        };
      }, []);

      const triggerProfileReaction = useCallback(
        (next: ProfileReaction) => {
          if (typeof window === "undefined") return;
          window.clearTimeout(reactionTimerRef.current);
          setLocalReaction(null);
          window.requestAnimationFrame(() => {
            setLocalReaction(next);
            onReaction?.(next);
            reactionTimerRef.current = window.setTimeout(() => {
              setLocalReaction(null);
            }, REACTION_DURATIONS_MS[next]);
          });
        },
        [onReaction]
      );

      const triggerPop = useCallback(() => {
        const el = svgRef.current;
        if (!el || typeof window === "undefined") return;
        window.clearTimeout(popTimerRef.current);
        el.removeAttribute("data-wf-pop");
        void el.getBoundingClientRect();
        el.setAttribute("data-wf-pop", "true");
        popTimerRef.current = window.setTimeout(() => {
          el.removeAttribute("data-wf-pop");
        }, 350);
      }, []);

      const handleRef = useCallback(
        (node: SVGSVGElement | null) => {
          svgRef.current = node;
          assignRef(forwardedRef, node);
        },
        [forwardedRef]
      );

      const handlePointerEnter = useCallback(
        (event: PointerEvent<SVGSVGElement>) => {
          if (
            interactive &&
            pack === "profiles" &&
            !isControlledReaction &&
            event.pointerType === "mouse" &&
            !localReaction
          ) {
            triggerProfileReaction("delight");
          }
          onPointerEnter?.(event);
        },
        [
          interactive,
          pack,
          isControlledReaction,
          localReaction,
          triggerProfileReaction,
          onPointerEnter,
        ]
      );

      const handlePointerMove = useCallback(
        (event: PointerEvent<SVGSVGElement>) => {
          if (
            interactive &&
            (pack === "blocks" || pack === "doodles" || pack === "bloom")
          ) {
            const el = svgRef.current;
            if (el) {
              const rect = el.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {
                const nx = Math.max(
                  -1,
                  Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2)
                );
                const ny = Math.max(
                  -1,
                  Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2)
                );
                el.setAttribute("data-wf-tracking", "true");
                if (pack === "blocks") {
                  el.style.setProperty("--wf-eye-x", `${(nx * 7.5).toFixed(2)}px`);
                  el.style.setProperty("--wf-eye-y", `${(ny * 6.5).toFixed(2)}px`);
                } else {
                  el.style.setProperty("--wf-shift-x", `${(nx * 2.4).toFixed(2)}px`);
                  el.style.setProperty("--wf-shift-y", `${(ny * 2.0).toFixed(2)}px`);
                  el.style.setProperty("--wf-tilt", `${(nx * 5.5).toFixed(2)}deg`);
                }
              }
            }
          }
          onPointerMove?.(event);
        },
        [interactive, pack, onPointerMove]
      );

      const handlePointerLeave = useCallback(
        (event: PointerEvent<SVGSVGElement>) => {
          if (
            interactive &&
            (pack === "blocks" || pack === "doodles" || pack === "bloom")
          ) {
            const el = svgRef.current;
            if (el) {
              el.removeAttribute("data-wf-tracking");
              if (pack === "blocks") {
                el.style.setProperty("--wf-eye-x", "0px");
                el.style.setProperty("--wf-eye-y", "0px");
              } else {
                el.style.setProperty("--wf-shift-x", "0px");
                el.style.setProperty("--wf-shift-y", "0px");
                el.style.setProperty("--wf-tilt", "0deg");
              }
            }
          }
          onPointerLeave?.(event);
        },
        [interactive, pack, onPointerLeave]
      );

      const handleClick = useCallback(
        (event: MouseEvent<SVGSVGElement>) => {
          if (interactive) {
            if (pack === "profiles" && !isControlledReaction) {
              const next =
                REACTION_CYCLE[cycleIndexRef.current % REACTION_CYCLE.length];
              cycleIndexRef.current += 1;
              triggerProfileReaction(next);
            } else if (
              pack === "blocks" ||
              pack === "doodles" ||
              pack === "bloom"
            ) {
              triggerPop();
            }
          }
          onClick?.(event);
        },
        [
          interactive,
          pack,
          isControlledReaction,
          triggerProfileReaction,
          triggerPop,
          onClick,
        ]
      );

      const handleKeyDown = useCallback(
        (event: KeyboardEvent<SVGSVGElement>) => {
          if (
            interactive &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            if (event.key === "Enter" && !event.repeat) {
              event.currentTarget.dispatchEvent(
                new globalThis.MouseEvent("click", { bubbles: true })
              );
            }
          }
          onKeyDown?.(event);
        },
        [interactive, onKeyDown]
      );

      const handleKeyUp = useCallback(
        (event: KeyboardEvent<SVGSVGElement>) => {
          if (interactive && event.key === " ") {
            event.preventDefault();
            event.currentTarget.dispatchEvent(
              new globalThis.MouseEvent("click", { bubbles: true })
            );
          }
          onKeyUp?.(event);
        },
        [interactive, onKeyUp]
      );

      const handleImgError = useCallback(
        (event: SyntheticEvent<HTMLImageElement>) => {
          if (src) {
            setFailedSrc(src);
          }
          imgProps?.onError?.(event);
          onImageError?.(event);
        },
        [src, imgProps, onImageError]
      );

      if (showImage && src) {
        const resolvedShape = resolveShape(shape, square);
        const resolvedAlt =
          alt ??
          (typeof title === "string"
            ? title
            : title === true
              ? (name?.trim() || built.resolved.name)
              : "");
        const imgStyle: CSSProperties = {
          display: "inline-block",
          flexShrink: 0,
          verticalAlign: "middle",
          width: size,
          height: size,
          objectFit: "cover",
          borderRadius: shapeBorderRadius(resolvedShape, size),
          cursor: interactive ? "pointer" : undefined,
          ...style,
          ...imgProps?.style,
        };
        const imgClassName = [className, imgProps?.className]
          .filter(Boolean)
          .join(" ");

        return (
          <img
            {...imgProps}
            src={src}
            alt={resolvedAlt}
            width={typeof size === "number" ? size : undefined}
            height={typeof size === "number" ? size : undefined}
            className={imgClassName || undefined}
            style={imgStyle}
            data-wf-image="true"
            data-wf-shape={resolvedShape}
            onError={handleImgError}
          />
        );
      }

      const combinedClass = [built.rootClass, className]
        .filter(Boolean)
        .join(" ");

      const resolvedMotion: AvatarMotion = motion;
      const mergedStyle: CSSProperties = {
        display: "inline-block",
        flexShrink: 0,
        verticalAlign: "middle",
        cursor: interactive ? "pointer" : undefined,
        ...style,
      };

      const dataAttrs: Record<string, string | undefined> = {
        ...built.dataAttributes,
        "data-wf-motion": resolvedMotion,
        "data-pa-reaction":
          pack === "profiles" && activeReaction ? activeReaction : undefined,
      };

      const defaultLabel =
        built.titleText || (interactive ? built.resolved.name : undefined);
      const accessibleLabel = svgProps["aria-label"] ?? defaultLabel;
      const resolvedRole =
        svgProps.role ?? (interactive ? "button" : built.titleText ? "img" : undefined);
      const resolvedTabIndex =
        svgProps.tabIndex ?? (interactive ? 0 : undefined);
      const resolvedAriaHidden =
        svgProps["aria-hidden"] ??
        (interactive || accessibleLabel ? undefined : true);

      return (
        <svg
          ref={handleRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={built.viewBox}
          width={size}
          height={size}
          fill="none"
          {...dataAttrs}
          {...svgProps}
          role={resolvedRole}
          tabIndex={resolvedTabIndex}
          aria-label={accessibleLabel}
          aria-hidden={resolvedAriaHidden}
          className={combinedClass || undefined}
          style={mergedStyle}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          dangerouslySetInnerHTML={innerHtml}
        />
      );
    }
  );

  AvatarComponent.displayName = displayName;
  return AvatarComponent;
}
