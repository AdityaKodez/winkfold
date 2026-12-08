import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
} from "./generated/index.js";
import {
  buildAvatarSvg,
  escapeXml,
  resolveShape,
  type AvatarBaseOptions,
} from "./engine.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type {
  AvatarMotion,
  AvatarShape,
  AvatarVariant,
  ProfileReaction,
} from "./generated/types.js";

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

const VALID_VARIANTS = new Set<AvatarVariant>([
  "all",
  "doodles",
  "blocks",
  "profiles",
  "bloom",
]);
const VALID_SHAPES = new Set<AvatarShape>([
  "auto",
  "circle",
  "squircle",
  "square",
]);
const VALID_MOTIONS = new Set<AvatarMotion>(["auto", "hover", "always", "off"]);
const VALID_REACTIONS = new Set<ProfileReaction>([
  "delight",
  "curious",
  "sleepy",
]);

export interface WebAvatarOptions extends Omit<AvatarBaseOptions, "idPrefix"> {
  /** Optional photo URL with automatic fallback to the generated SVG. */
  src?: string | null;
  /** Alt text when src is rendered. */
  alt?: string;
  /** Fired when an interactive profile avatar reacts. */
  onReaction?: (reaction: ProfileReaction) => void;
}

export interface MountedAvatarHandle {
  update(next: Partial<WebAvatarOptions>): void;
  destroy(): void;
}

function parseBoolAttr(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "" || normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

function parseSizeAttr(value: string | null): number | string {
  if (!value) return 40;
  const trimmed = value.trim();
  const num = Number(trimmed);
  return Number.isFinite(num) && trimmed !== "" ? num : trimmed;
}

function parseColorsAttr(
  value: string | null
): readonly string[] | PaletteName | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed in PALETTES) return trimmed as PaletteName;
  const list = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return list.length > 0 ? list : undefined;
}

function shapeRadius(shape: AvatarShape, size: number | string): string {
  if (shape === "square") return "0px";
  if (shape === "squircle") {
    return typeof size === "number" ? `${Math.round(size * 0.24)}px` : "24%";
  }
  return "9999px";
}

function attachAvatarInteractions(
  svg: SVGSVGElement,
  pack: string,
  interactive: boolean,
  isControlledReaction: boolean,
  onReaction?: (reaction: ProfileReaction) => void
): () => void {
  if (!interactive) return () => {};

  let reactionTimer: number | undefined;
  let popTimer: number | undefined;
  let cycleIndex = 0;
  let localReaction: ProfileReaction | null = null;

  const triggerReaction = (next: ProfileReaction) => {
    window.clearTimeout(reactionTimer);
    localReaction = null;
    svg.removeAttribute("data-pa-reaction");
    window.requestAnimationFrame(() => {
      localReaction = next;
      svg.setAttribute("data-pa-reaction", next);
      onReaction?.(next);
      reactionTimer = window.setTimeout(() => {
        localReaction = null;
        if (!isControlledReaction) {
          svg.removeAttribute("data-pa-reaction");
        }
      }, REACTION_DURATIONS_MS[next]);
    });
  };

  const triggerPop = () => {
    window.clearTimeout(popTimer);
    svg.removeAttribute("data-wf-pop");
    void svg.getBoundingClientRect();
    svg.setAttribute("data-wf-pop", "true");
    popTimer = window.setTimeout(() => {
      svg.removeAttribute("data-wf-pop");
    }, 350);
  };

  const onPointerEnter = (event: PointerEvent) => {
    if (
      pack === "profiles" &&
      !isControlledReaction &&
      event.pointerType === "mouse" &&
      !localReaction
    ) {
      triggerReaction("delight");
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (pack !== "blocks" && pack !== "doodles" && pack !== "bloom") return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(
      -1,
      Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2)
    );
    const ny = Math.max(
      -1,
      Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2)
    );
    svg.setAttribute("data-wf-tracking", "true");
    if (pack === "blocks") {
      svg.style.setProperty("--wf-eye-x", `${(nx * 7.5).toFixed(2)}px`);
      svg.style.setProperty("--wf-eye-y", `${(ny * 6.5).toFixed(2)}px`);
    } else {
      svg.style.setProperty("--wf-shift-x", `${(nx * 2.4).toFixed(2)}px`);
      svg.style.setProperty("--wf-shift-y", `${(ny * 2.0).toFixed(2)}px`);
      svg.style.setProperty("--wf-tilt", `${(nx * 5.5).toFixed(2)}deg`);
    }
  };

  const onPointerLeave = () => {
    if (pack !== "blocks" && pack !== "doodles" && pack !== "bloom") return;
    svg.removeAttribute("data-wf-tracking");
    if (pack === "blocks") {
      svg.style.setProperty("--wf-eye-x", "0px");
      svg.style.setProperty("--wf-eye-y", "0px");
    } else {
      svg.style.setProperty("--wf-shift-x", "0px");
      svg.style.setProperty("--wf-shift-y", "0px");
      svg.style.setProperty("--wf-tilt", "0deg");
    }
  };

  const onClick = () => {
    if (pack === "profiles" && !isControlledReaction) {
      const next = REACTION_CYCLE[cycleIndex % REACTION_CYCLE.length];
      cycleIndex += 1;
      triggerReaction(next);
    } else if (pack === "blocks" || pack === "doodles" || pack === "bloom") {
      triggerPop();
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (event.key === "Enter" && !event.repeat) {
      onClick();
    }
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== " ") return;
    event.preventDefault();
    onClick();
  };

  svg.addEventListener("pointerenter", onPointerEnter);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerleave", onPointerLeave);
  svg.addEventListener("click", onClick);
  svg.addEventListener("keydown", onKeyDown);
  svg.addEventListener("keyup", onKeyUp);

  return () => {
    window.clearTimeout(reactionTimer);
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

  const renderSvg = () => {
    const motion: AvatarMotion = options.motion ?? "auto";
    const built = buildAvatarSvg(
      ALL_AVATARS,
      {
        ...options,
        size,
        motion,
        interactive,
        reaction:
          interactive || options.reaction
            ? (options.reaction ?? "delight")
            : null,
        idPrefix: instanceToken,
      },
      PROFILES_REACTION_CSS,
      true
    );

    const attrs = Object.entries({
      ...built.dataAttributes,
      "data-wf-motion": motion,
      ...(built.resolved.pack === "profiles" && options.reaction
        ? { "data-pa-reaction": options.reaction }
        : {}),
    })
      .map(([k, v]) => `${k}="${escapeXml(v)}"`)
      .join(" ");

    const titleTag = built.titleText
      ? `<title>${escapeXml(built.titleText)}</title>`
      : "";
    const styleTag = built.css ? `<style>${built.css}</style>` : "";
    const label = built.titleText || (interactive ? built.resolved.name : "");
    const a11yAttrs = interactive
      ? `role="button" tabindex="0" aria-label="${escapeXml(label)}"`
      : built.titleText
        ? `role="img" aria-label="${escapeXml(built.titleText)}"`
        : 'aria-hidden="true"';

    const hostCss =
      root instanceof ShadowRoot
        ? `<style>:host{display:inline-block;line-height:0;vertical-align:middle}svg{display:block;width:${sizeCss};height:${sizeCss};${interactive ? "cursor:pointer;" : ""}}</style>`
        : "";

    root.innerHTML =
      hostCss +
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="${escapeXml(String(size))}" height="${escapeXml(String(size))}" fill="none" ${built.rootClass ? `class="${escapeXml(built.rootClass)}"` : ""} ${a11yAttrs} ${attrs}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;

    const svg = root.querySelector("svg");
    if (!svg) return () => {};
    return attachAvatarInteractions(
      svg,
      built.resolved.pack,
      interactive,
      Boolean(options.reaction),
      onReaction
    );
  };

  if (options.src) {
    let cleanupFallback = () => {};
    const img = document.createElement("img");
    img.src = options.src;
    img.alt =
      options.alt ??
      (typeof options.title === "string"
        ? options.title
        : options.title === true
          ? (options.name?.trim() || "Avatar")
          : "");
    if (typeof size === "number") {
      img.width = size;
      img.height = size;
    }
    img.setAttribute("data-wf-image", "true");
    img.setAttribute("data-wf-shape", resolvedShape);
    img.style.display = "block";
    img.style.width = sizeCss;
    img.style.height = sizeCss;
    img.style.objectFit = "cover";
    img.style.borderRadius = shapeRadius(resolvedShape, size);
    if (interactive) img.style.cursor = "pointer";

    const onError = () => {
      cleanupFallback = renderSvg();
    };
    img.addEventListener("error", onError, { once: true });

    root.innerHTML = "";
    if (root instanceof ShadowRoot) {
      const style = document.createElement("style");
      style.textContent =
        ":host{display:inline-block;line-height:0;vertical-align:middle}";
      root.appendChild(style);
    }
    root.appendChild(img);

    return () => {
      img.removeEventListener("error", onError);
      cleanupFallback();
    };
  }

  return renderSvg();
}

const BaseHTMLElement =
  typeof HTMLElement !== "undefined"
    ? HTMLElement
    : (class {} as typeof HTMLElement);

export class WinkfoldAvatarElement extends BaseHTMLElement {
  static observedAttributes = [
    "name",
    "variant",
    "avatar",
    "size",
    "colors",
    "shape",
    "square",
    "motion",
    "interactive",
    "reaction",
    "background",
    "title",
    "src",
    "alt",
  ] as const;

  #shadow: ShadowRoot | null = null;
  #cleanup: (() => void) | null = null;
  #token = `wfw${++webInstanceCounter}`;

  connectedCallback() {
    if (!this.#shadow && typeof this.attachShadow === "function") {
      this.#shadow = this.attachShadow({ mode: "open" });
    }
    this.#render();
  }

  disconnectedCallback() {
    this.#cleanup?.();
    this.#cleanup = null;
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.#render();
    }
  }

  #readOptions(): WebAvatarOptions {
    const rawVariant = this.getAttribute("variant")?.trim().toLowerCase();
    const variant: AvatarVariant | undefined =
      rawVariant && VALID_VARIANTS.has(rawVariant as AvatarVariant)
        ? (rawVariant as AvatarVariant)
        : undefined;

    const rawShape = this.getAttribute("shape")?.trim().toLowerCase();
    const shape: AvatarShape | undefined =
      rawShape && VALID_SHAPES.has(rawShape as AvatarShape)
        ? (rawShape as AvatarShape)
        : undefined;

    const rawMotion = this.getAttribute("motion")?.trim().toLowerCase();
    const motion: AvatarMotion =
      rawMotion && VALID_MOTIONS.has(rawMotion as AvatarMotion)
        ? (rawMotion as AvatarMotion)
        : "auto";

    const rawReaction = this.getAttribute("reaction")?.trim().toLowerCase();
    const reaction: ProfileReaction | null =
      rawReaction && VALID_REACTIONS.has(rawReaction as ProfileReaction)
        ? (rawReaction as ProfileReaction)
        : null;

    const rawTitle = this.getAttribute("title");
    const title: boolean | string =
      rawTitle === null
        ? false
        : rawTitle === "" || rawTitle === "true"
          ? true
          : rawTitle === "false"
            ? false
            : rawTitle;

    return {
      name: this.getAttribute("name") ?? undefined,
      variant,
      avatar: this.getAttribute("avatar") ?? undefined,
      size: parseSizeAttr(this.getAttribute("size")),
      colors: parseColorsAttr(this.getAttribute("colors")),
      shape,
      square: parseBoolAttr(this.getAttribute("square")),
      motion,
      interactive: parseBoolAttr(this.getAttribute("interactive")) ?? false,
      reaction,
      background: this.getAttribute("background") ?? undefined,
      title,
      src: this.getAttribute("src") ?? undefined,
      alt: this.getAttribute("alt") ?? undefined,
    };
  }

  #render() {
    if (!this.#shadow) return;
    this.#cleanup?.();
    this.#cleanup = renderIntoContainer(
      this.#shadow,
      this.#readOptions(),
      this.#token,
      (reaction) => {
        this.dispatchEvent(
          new CustomEvent("wf-reaction", {
            detail: { reaction },
            bubbles: true,
            composed: true,
          })
        );
      }
    );
  }
}

/** Register the <winkfold-avatar> custom element (safe to call multiple times or in SSR). */
export function defineWinkfoldAvatar(tagName = "winkfold-avatar"): void {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, WinkfoldAvatarElement);
  }
}

/** Imperatively mount a Winkfold avatar into any DOM element (vanilla JS, Vue, Svelte, Astro). */
export function mountAvatar(
  target: HTMLElement,
  initialOptions: WebAvatarOptions = {}
): MountedAvatarHandle {
  const token = `wfm${++webInstanceCounter}`;
  let current: WebAvatarOptions = { ...initialOptions };
  let cleanup = renderIntoContainer(target, current, token, current.onReaction);

  return {
    update(next: Partial<WebAvatarOptions>) {
      cleanup();
      current = { ...current, ...next };
      cleanup = renderIntoContainer(target, current, token, current.onReaction);
    },
    destroy() {
      cleanup();
      target.innerHTML = "";
    },
  };
}

export { PALETTES };
export type {
  AvatarMotion,
  AvatarShape,
  AvatarVariant,
  PaletteName,
  ProfileReaction,
};
