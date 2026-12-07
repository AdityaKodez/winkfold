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
  type MouseEvent,
  type MutableRefObject,
  type PointerEvent,
  type SVGProps,
} from "react";
import type { CompiledAvatar, ProfileReaction } from "../generated/types.js";
import { buildAvatarSvg, escapeXml, type AvatarBaseOptions } from "../engine.js";

const REACTION_CYCLE: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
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
  /** Fired when an interactive profile avatar triggers a reaction. */
  onReaction?: (reaction: ProfileReaction) => void;
  /** Set to false when the page supplies the avatar's animation CSS in a stylesheet. */
  embedStyles?: boolean;
}

export function createAvatarComponent<P extends AvatarProps = AvatarProps>(
  pool: readonly CompiledAvatar[],
  displayName: string,
  profileReactionCss?: string
) {
  const AvatarComponent = forwardRef<SVGSVGElement, P>(function WinkfoldAvatar(props, forwardedRef) {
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
      onReaction,
      className,
      style,
      onPointerMove,
      onPointerEnter,
      onPointerLeave,
      onClick,
      ...svgProps
    } = props as AvatarProps;

    const reactId = useId();
    const svgRef = useRef<SVGSVGElement | null>(null);
    const rectRef = useRef<DOMRect | null>(null);
    const reactionTimerRef = useRef<number | undefined>(undefined);
    const popTimerRef = useRef<number | undefined>(undefined);
    const cycleIndexRef = useRef(0);
    const [localReaction, setLocalReaction] = useState<ProfileReaction | null>(null);

    const isControlledReaction = reaction !== undefined;
    const activeReaction = isControlledReaction ? reaction : localReaction;
    const needsReactionCss = interactive || Boolean(activeReaction);

    const built = useMemo(
      () =>
        buildAvatarSvg(
          pool,
          {
            name,
            variant,
            avatar,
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
          embedStyles
        ),
      [
        name,
        variant,
        avatar,
        colors,
        shape,
        square,
        motion,
        interactive,
        needsReactionCss,
        background,
        title,
        embedStyles,
        reactId,
      ]
    );

    const pack = built.resolved.pack;
    const isTrackable = interactive && pack !== "profiles";

    const innerHtml = useMemo(
      () => ({
        __html:
          (built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "") +
          (built.css ? `<style>${built.css}</style>` : "") +
          built.innerMarkup,
      }),
      [built.titleText, built.css, built.innerMarkup]
    );

    useEffect(() => () => {
      window.clearTimeout(reactionTimerRef.current);
      window.clearTimeout(popTimerRef.current);
    }, []);

    const triggerProfileReaction = useCallback(
      (next: ProfileReaction) => {
        window.clearTimeout(reactionTimerRef.current);
        setLocalReaction(null);
        window.requestAnimationFrame(() => {
          setLocalReaction(next);
          onReaction?.(next);
          reactionTimerRef.current = window.setTimeout(
            () => setLocalReaction(null),
            REACTION_DURATIONS_MS[next]
          );
        });
      },
      [onReaction]
    );

    const handleRef = useCallback(
      (node: SVGSVGElement | null) => {
        svgRef.current = node;
        if (!forwardedRef) return;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else (forwardedRef as MutableRefObject<SVGSVGElement | null>).current = node;
      },
      [forwardedRef]
    );

    const handlePointerEnter = useCallback(
      (event: PointerEvent<SVGSVGElement>) => {
        if (isTrackable && svgRef.current) {
          rectRef.current = svgRef.current.getBoundingClientRect();
        } else if (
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
      [isTrackable, interactive, pack, isControlledReaction, localReaction, triggerProfileReaction, onPointerEnter]
    );

    const handlePointerMove = useCallback(
      (event: PointerEvent<SVGSVGElement>) => {
        const el = isTrackable ? svgRef.current : null;
        if (el) {
          const rect = rectRef.current ?? (rectRef.current = el.getBoundingClientRect());
          if (rect.width > 0 && rect.height > 0) {
            const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
            const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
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
        onPointerMove?.(event);
      },
      [isTrackable, pack, onPointerMove]
    );

    const handlePointerLeave = useCallback(
      (event: PointerEvent<SVGSVGElement>) => {
        rectRef.current = null;
        const el = isTrackable ? svgRef.current : null;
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
        onPointerLeave?.(event);
      },
      [isTrackable, pack, onPointerLeave]
    );

    const handleClick = useCallback(
      (event: MouseEvent<SVGSVGElement>) => {
        if (interactive) {
          if (pack === "profiles" && !isControlledReaction) {
            const next = REACTION_CYCLE[cycleIndexRef.current++ % REACTION_CYCLE.length];
            triggerProfileReaction(next);
          } else if (isTrackable && svgRef.current) {
            const el = svgRef.current;
            window.clearTimeout(popTimerRef.current);
            el.removeAttribute("data-wf-pop");
            void el.getBoundingClientRect();
            el.setAttribute("data-wf-pop", "true");
            popTimerRef.current = window.setTimeout(() => el.removeAttribute("data-wf-pop"), 350);
          }
        }
        onClick?.(event);
      },
      [interactive, isTrackable, pack, isControlledReaction, triggerProfileReaction, onClick]
    );

    const combinedClass = built.rootClass
      ? className ? `${built.rootClass} ${className}` : built.rootClass
      : className;

    const mergedStyle: CSSProperties = {
      display: "inline-block",
      flexShrink: 0,
      verticalAlign: "middle",
      cursor: interactive ? "pointer" : undefined,
      ...style,
    };

    return (
      <svg
        ref={handleRef}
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
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        {...built.dataAttributes}
        data-wf-motion={motion}
        data-pa-reaction={pack === "profiles" && activeReaction ? activeReaction : undefined}
        {...svgProps}
        dangerouslySetInnerHTML={innerHtml}
      />
    );
  });

  AvatarComponent.displayName = displayName;
  return AvatarComponent;
}
