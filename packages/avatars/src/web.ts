import { SEASONS, type AvatarSeason } from "./seasons/calendar.js";
import { subscribeSeason } from "./seasons/clock.js";
import { ALL_AVATARS, PROFILES_REACTION_CSS } from "./generated/index.js";
import {
  REACTION_CYCLE,
  REACTION_DURATIONS_MS,
  SQUIRCLE_CORNER_STYLE,
  applyPointerTracking,
  buildAvatarSvg,
  escapeXml,
  resetPointerTracking,
  resolveAltText,
  resolveShape,
  shapeBorderRadius,
  type AvatarBaseOptions,
} from "./engine.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarPack, AvatarShape, AvatarVariant, ProfileReaction } from "./generated/types.js";

const VALID_SEASONS = new Set<AvatarSeason>(["auto", ...SEASONS]);
const VALID_VARIANTS = new Set<AvatarVariant>(["all", ...ALL_AVATARS.map(item => item.pack as AvatarVariant)]);
const VALID_SHAPES = new Set<AvatarShape>(["auto", "circle", "squircle", "square"]);
const VALID_MOTIONS = new Set<AvatarMotion>(["auto", "hover", "always", "off"]);
const VALID_REACTIONS = new Set<ProfileReaction>(["delight", "curious", "sleepy"]);

export interface WebAvatarOptions extends Omit<AvatarBaseOptions, "idPrefix"> {
  src?: string | null;
  alt?: string;
  embedStyles?: boolean;
  onReaction?: (reaction: ProfileReaction) => void;
}

export interface MountedAvatarHandle {
  update(next: Partial<WebAvatarOptions>): void;
  destroy(): void;
}

const parseEnum = <T extends string>(val: string | null, set: Set<T>): T | undefined => {
  const n = val?.trim().toLowerCase();
  return n && set.has(n as T) ? (n as T) : undefined;
};

function parseBoolAttr(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  const n = value.trim().toLowerCase();
  return n === "" || n === "true" || n === "1" ? true : n === "false" || n === "0" ? false : undefined;
}

function parseSizeAttr(value: string | null): number | string {
  const t = value?.trim();
  if (!t) return 40;
  const n = Number(t);
  return Number.isFinite(n) ? n : t;
}

function parseColorsAttr(value: string | null): readonly string[] | PaletteName | undefined {
  const t = value?.trim();
  if (!t) return undefined;
  if (Object.prototype.hasOwnProperty.call(PALETTES, t)) return t as PaletteName;
  const list = t.split(",").map((p) => p.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

function attachAvatarInteractions(
  svg: SVGSVGElement,
  pack: AvatarPack,
  interactive: boolean,
  isControlledReaction: boolean,
  onReaction?: (reaction: ProfileReaction) => void
): () => void {
  if (!interactive) return () => {};
  const tracks = pack !== "profiles";
  let reactionTimer: number | undefined;
  let reactionRaf: number | undefined;
  let popTimer: number | undefined;
  let cycleIndex = 0;
  let localReaction: ProfileReaction | null = null;

  const triggerReaction = (next: ProfileReaction) => {
    window.clearTimeout(reactionTimer);
    if (reactionRaf !== undefined) window.cancelAnimationFrame(reactionRaf);
    localReaction = null;
    svg.removeAttribute("data-pa-reaction");
    reactionRaf = window.requestAnimationFrame(() => {
      reactionRaf = undefined;
      localReaction = next;
      svg.setAttribute("data-pa-reaction", next);
      onReaction?.(next);
      reactionTimer = window.setTimeout(() => {
        localReaction = null;
        if (!isControlledReaction) svg.removeAttribute("data-pa-reaction");
      }, REACTION_DURATIONS_MS[next]);
    });
  };

  const triggerPop = () => {
    const motion = svg.dataset.wfMotion;
    if (motion === "off") return;
    if (motion !== "always" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    window.clearTimeout(popTimer);
    svg.removeAttribute("data-wf-pop");
    void svg.getBoundingClientRect();
    svg.setAttribute("data-wf-pop", "true");
    popTimer = window.setTimeout(() => svg.removeAttribute("data-wf-pop"), 350);
  };

  const onPointerEnter = (e: PointerEvent) => {
    if (pack === "profiles" && !isControlledReaction && e.pointerType === "mouse" && !localReaction) {
      triggerReaction("delight");
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (tracks) applyPointerTracking(svg, pack, e.clientX, e.clientY);
  };
  const onPointerLeave = () => {
    if (tracks) resetPointerTracking(svg, pack);
  };
  const onClick = () => {
    if (pack === "profiles" && !isControlledReaction) {
      triggerReaction(REACTION_CYCLE[cycleIndex++ % REACTION_CYCLE.length]);
    } else if (tracks) triggerPop();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (e.key === "Enter" && !e.repeat) onClick();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === " ") { e.preventDefault(); onClick(); }
  };

  svg.addEventListener("pointerenter", onPointerEnter);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerleave", onPointerLeave);
  svg.addEventListener("click", onClick);
  svg.addEventListener("keydown", onKeyDown);
  svg.addEventListener("keyup", onKeyUp);
  return () => {
    window.clearTimeout(reactionTimer);
    if (reactionRaf !== undefined) window.cancelAnimationFrame(reactionRaf);
    window.clearTimeout(popTimer);
    svg.removeEventListener("pointerenter", onPointerEnter);
    svg.removeEventListener("pointermove", onPointerMove);
    svg.removeEventListener("pointerleave", onPointerLeave);
    svg.removeEventListener("click", onClick);
    svg.removeEventListener("keydown", onKeyDown);
    svg.removeEventListener("keyup", onKeyUp);
  };
}

let webInstanceCounter = 0;

const isShadowRoot = (node: ShadowRoot | HTMLElement): node is ShadowRoot =>
  typeof ShadowRoot !== "undefined" && node instanceof ShadowRoot;

function renderIntoContainer(
  root: ShadowRoot | HTMLElement,
  options: WebAvatarOptions,
  instanceToken: string,
  onReaction?: (reaction: ProfileReaction) => void
): () => void {
  const size = options.size ?? 40;
  const interactive = Boolean(options.interactive);
  const resolvedShape = resolveShape(options.shape, options.square);
  const sizeCss = typeof size === "number" ? `${size}px` : size;

  const embedStyles = options.embedStyles ?? true;
  const nonceAttr = options.nonce ? ` nonce="${escapeXml(options.nonce)}"` : "";

  const drawSvg = () => {
    const motion: AvatarMotion = options.motion ?? "auto";
    const built = buildAvatarSvg(
      ALL_AVATARS,
      { ...options, size, motion, interactive, idPrefix: instanceToken },
      PROFILES_REACTION_CSS,
      embedStyles
    );
    const attrs = Object.entries({
      ...built.dataAttributes,
      "data-wf-motion": motion,
      ...(built.resolved.pack === "profiles" && options.reaction ? { "data-pa-reaction": options.reaction } : {}),
    }).map(([k, v]) => `${k}="${escapeXml(v)}"`).join(" ");

    const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
    const styleTag = built.css ? `<style${nonceAttr}>${built.css}</style>` : "";
    const a11yAttrs = interactive
      ? `role="button" tabindex="0" aria-label="${escapeXml(built.titleText || built.resolved.name)}"`
      : built.titleText ? `role="img" aria-label="${escapeXml(built.titleText)}"` : 'aria-hidden="true"';
    const hostCss = isShadowRoot(root) && embedStyles
      ? `<style${nonceAttr}>:host{display:inline-block;line-height:0;vertical-align:middle}svg{display:block;width:${sizeCss};height:${sizeCss};${interactive ? "cursor:pointer;" : ""}}</style>`
      : "";

    root.innerHTML = `${hostCss}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="${escapeXml(String(size))}" height="${escapeXml(String(size))}" fill="none" ${built.rootClass ? `class="${escapeXml(built.rootClass)}"` : ""} ${a11yAttrs} ${attrs}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;
    const svg = root.querySelector("svg");
    return svg ? attachAvatarInteractions(svg, built.resolved.pack, interactive, Boolean(options.reaction), onReaction) : () => {};
  };

  const renderSvg = () => {
    let detach = drawSvg();
    if (options.season !== "auto") return detach;
    const unsubscribe = subscribeSeason(() => {
      detach();
      detach = drawSvg();
    });
    return () => { unsubscribe(); detach(); };
  };

  if (options.src) {
    let cleanupFallback = () => {};
    const img = document.createElement("img");
    img.src = options.src;
    img.alt = resolveAltText(options.alt, options.title, options.name?.trim() || "Avatar");
    if (typeof size === "number") { img.width = size; img.height = size; }
    img.setAttribute("data-wf-image", "true");
    img.setAttribute("data-wf-shape", resolvedShape);
    if (embedStyles) {
      Object.assign(img.style, {
        display: "block", width: sizeCss, height: sizeCss, objectFit: "cover",
        borderRadius: shapeBorderRadius(resolvedShape, size),
        cursor: interactive ? "pointer" : "",
      });
    } else if (interactive) {
      img.setAttribute("data-wf-interactive", "true");
    }
    const onError = () => { cleanupFallback = renderSvg(); };
    img.addEventListener("error", onError, { once: true });
    root.innerHTML = "";
    if (embedStyles) {
      const style = document.createElement("style");
      if (options.nonce) style.nonce = options.nonce;
      style.textContent = (isShadowRoot(root)
        ? ":host{display:inline-block;line-height:0;vertical-align:middle}"
        : "") + SQUIRCLE_CORNER_STYLE;
      root.appendChild(style);
    }
    if (!embedStyles && typeof size === "string") {
      // SVG dimensions accept CSS lengths such as 3rem, unlike HTML img dimensions.
      const length = escapeXml(size);
      root.innerHTML = `<svg data-wf-photo role="presentation" width="${length}" height="${length}"><foreignObject width="100%" height="100%"></foreignObject></svg>`;
      root.querySelector("foreignObject")!.appendChild(img);
    } else {
      root.appendChild(img);
    }
    return () => { img.removeEventListener("error", onError); cleanupFallback(); };
  }

  return renderSvg();
}

const BaseHTMLElement = typeof HTMLElement !== "undefined" ? HTMLElement : (class {} as typeof HTMLElement);

export class WinkfoldAvatarElement extends BaseHTMLElement {
  static observedAttributes = [
    "name", "variant", "avatar", "size", "colors", "season", "shape", "square",
    "motion", "interactive", "reaction", "background", "title", "src", "alt",
    "embed-styles", "nonce",
  ] as const;

  #shadow: ShadowRoot | null = null;
  #cleanup: (() => void) | null = null;
  #token = `wfw${++webInstanceCounter}`;

  connectedCallback() {
    this.#render();
  }
  disconnectedCallback() { this.#cleanup?.(); this.#cleanup = null; }
  attributeChangedCallback() { if (this.isConnected) this.#render(); }

  #readOptions(): WebAvatarOptions {
    const rawTitle = this.getAttribute("title");
    return {
      name: this.getAttribute("name") ?? undefined,
      variant: parseEnum(this.getAttribute("variant"), VALID_VARIANTS),
      avatar: this.getAttribute("avatar") ?? undefined,
      size: parseSizeAttr(this.getAttribute("size")),
      colors: parseColorsAttr(this.getAttribute("colors")),
      season: parseEnum(this.getAttribute("season"), VALID_SEASONS),
      shape: parseEnum(this.getAttribute("shape"), VALID_SHAPES),
      square: parseBoolAttr(this.getAttribute("square")),
      motion: parseEnum(this.getAttribute("motion"), VALID_MOTIONS) ?? "auto",
      interactive: parseBoolAttr(this.getAttribute("interactive")) ?? false,
      reaction: parseEnum(this.getAttribute("reaction"), VALID_REACTIONS) ?? null,
      background: this.getAttribute("background") ?? undefined,
      title: rawTitle === null || rawTitle === "false" ? false : rawTitle === "" || rawTitle === "true" ? true : rawTitle,
      src: this.getAttribute("src") ?? undefined,
      alt: this.getAttribute("alt") ?? undefined,
      embedStyles: parseBoolAttr(this.getAttribute("embed-styles")),
      nonce: (this.nonce || this.getAttribute("nonce")) || undefined,
    };
  }

  #render() {
    const options = this.#readOptions();
    const embedStyles = options.embedStyles ?? true;
    const hadFocus = options.interactive && (this.#shadow?.activeElement ?? this.ownerDocument?.activeElement) ===
      (this.#shadow ?? this).querySelector("svg");
    if (embedStyles) {
      if (!this.#shadow && typeof this.attachShadow === "function") {
        this.#shadow = this.attachShadow({ mode: "open" });
      }
      if (!this.#shadow) return;
      if (this.innerHTML) this.innerHTML = "";
    } else if (this.#shadow) {
      this.#shadow.innerHTML = "<slot></slot>";
    }
    this.#cleanup?.();
    const root = embedStyles ? this.#shadow! : this;
    this.#cleanup = renderIntoContainer(root, options, this.#token, (reaction) => {
      this.dispatchEvent(new CustomEvent("wf-reaction", { detail: { reaction }, bubbles: true, composed: true }));
    });
    if (hadFocus) root.querySelector("svg")?.focus({ preventScroll: true });
  }
}

export function defineWinkfoldAvatar(tagName = "winkfold-avatar"): void {
  if (typeof customElements !== "undefined" && !customElements.get(tagName)) {
    customElements.define(tagName, WinkfoldAvatarElement);
  }
}

export function mountAvatar(target: HTMLElement, initialOptions: WebAvatarOptions = {}): MountedAvatarHandle {
  const token = `wfm${++webInstanceCounter}`;
  let current: WebAvatarOptions = { ...initialOptions };
  let cleanup = renderIntoContainer(target, current, token, current.onReaction);
  return {
    update(next: Partial<WebAvatarOptions>) {
      cleanup();
      current = { ...current, ...next };
      cleanup = renderIntoContainer(target, current, token, current.onReaction);
    },
    destroy() { cleanup(); target.innerHTML = ""; },
  };
}

export { PALETTES };
export type { AvatarMotion, AvatarSeason, AvatarShape, AvatarVariant, PaletteName, ProfileReaction };
