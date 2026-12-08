"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import Avatar from "@winkfold/avatars";
import {
  PALETTES,
  renderAvatarSvg,
  resolveAvatar,
  type AvatarPack,
  type AvatarShape,
  type PaletteName,
  type ProfileReaction,
} from "@winkfold/avatars/core";
import { highlightCode, type CodeLanguage } from "@/lib/highlight";
import { LanguageLogo } from "./code-block";

export interface InspectorTarget {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
  readonly seedName?: string;
  readonly shapeOverride?: AvatarShape;
}

type ExportTab = "react" | "rsc" | "html" | "js" | "url";
type SurfaceMode = "auto" | "light" | "dark";
type CopySlot = "svg" | "snippet" | "id" | "color";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const PREVIEW_SIZES = [16, 24, 32, 48] as const;

const MOBILE_QUERY = "(max-width: 720px)";

function subscribeMobile(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getMobileSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getMobileServerSnapshot() {
  return false;
}

const PACK_LABELS: Record<AvatarPack, string> = {
  doodles: "Doodles",
  blocks: "Blocks",
  profiles: "Profiles",
  bloom: "Bloom",
};

const SUBPATH_EXPORT_NAME: Record<AvatarPack, string> = {
  doodles: "DoodlesAvatar",
  blocks: "BlocksAvatar",
  profiles: "ProfilesAvatar",
  bloom: "BloomAvatar",
};

const EXPORT_TABS: readonly {
  readonly id: ExportTab;
  readonly label: string;
  readonly language: CodeLanguage;
  readonly codeLabel: string;
  readonly filename?: string;
}[] = [
  { id: "react", label: "React", language: "tsx", codeLabel: "TSX", filename: "subpath" },
  { id: "rsc", label: "RSC", language: "tsx", codeLabel: "TSX", filename: "server" },
  { id: "html", label: "HTML", language: "html", codeLabel: "HTML", filename: "web component" },
  { id: "js", label: "JS", language: "ts", codeLabel: "JS", filename: "core" },
  { id: "url", label: "URL", language: "html", codeLabel: "HTML", filename: "hosted api" },
];

function buildApiQuery(
  target: InspectorTarget,
  shape: AvatarShape,
  palette: PaletteName | "default",
  format: "svg" | "png",
  size = 128,
  download = false
): string {
  const params = new URLSearchParams({
    avatar: target.id,
    size: String(size),
  });
  if (target.seedName) {
    params.set("name", target.seedName);
  } else if (palette !== "default") {
    params.set("name", target.name);
  }
  if (shape !== "auto") {
    params.set("shape", shape);
  }
  if (palette !== "default") {
    params.set("palette", palette);
  }
  if (format === "png") {
    params.set("format", "png");
  } else {
    params.set("motion", "auto");
  }
  if (download) {
    params.set("download", "1");
  }
  return `/api/avatar?${params.toString()}`;
}

function CopyIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.75 10.5h-.5A1.25 1.25 0 0 1 2 9.25v-6A1.25 1.25 0 0 1 3.25 2h6A1.25 1.25 0 0 1 10.5 3.25v.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.25 8.5 6.4 11.65 12.75 4.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.75v7.25M5 7.25 8 10.25l3-3M2.75 11.75v1a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8 1.25a6.75 6.75 0 0 0-2.134 13.154c.338.062.462-.146.462-.325 0-.16-.006-.585-.01-1.148-1.878.408-2.275-.905-2.275-.905-.307-.78-.75-.988-.75-.988-.613-.419.046-.41.046-.41.678.047 1.035.696 1.035.696.603 1.033 1.582.735 1.968.562.061-.437.236-.735.43-.904-1.5-.17-3.076-.75-3.076-3.337 0-.737.263-1.34.695-1.812-.07-.17-.302-.858.066-1.788 0 0 .567-.182 1.857.692a6.47 6.47 0 0 1 3.38 0c1.29-.874 1.856-.692 1.856-.692.369.93.137 1.618.067 1.788.433.472.694 1.075.694 1.812 0 2.594-1.579 3.165-3.084 3.332.243.209.459.621.459 1.251 0 .904-.008 1.633-.008 1.855 0 .18.122.39.465.324A6.75 6.75 0 0 0 8 1.25Z"
      />
    </svg>
  );
}

function ChevronRightIcon({ rotated = false }: { rotated?: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="wf-inspector-chevron"
      data-rotated={rotated ? "true" : undefined}
    >
      <path
        d="M6.25 4.25 10 8l-3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AvatarInspectorDialog({
  target,
  shape,
  palette,
  tab,
  onTabChange,
  selectedSize,
  onSelectedSizeChange,
  surface,
  onSurfaceChange,
  isMobile,
  onClose,
}: {
  target: InspectorTarget;
  shape: AvatarShape;
  palette: PaletteName | "default";
  tab: ExportTab;
  onTabChange: (tab: ExportTab) => void;
  selectedSize: (typeof PREVIEW_SIZES)[number];
  onSelectedSizeChange: (size: (typeof PREVIEW_SIZES)[number]) => void;
  surface: SurfaceMode;
  onSurfaceChange: (surface: SurfaceMode) => void;
  isMobile: boolean;
  onClose: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const [reaction, setReaction] = useState<ProfileReaction | null>(null);
  const [reactionTick, setReactionTick] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copiedSlot, setCopiedSlot] = useState<CopySlot | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);

  const effectiveShape = target.shapeOverride ?? shape;
  const colors = palette === "default" ? undefined : palette;

  const resolved = useMemo(
    () =>
      resolveAvatar({
        name: target.seedName ?? target.name,
        avatar: target.id,
        shape: effectiveShape,
        colors,
      }),
    [target, effectiveShape, colors]
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    return () => window.clearTimeout(copyTimerRef.current);
  }, []);

  const copyValue = useCallback(async (slot: CopySlot, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSlot(slot);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedSlot(null), 1700);
    } catch {
      setCopiedSlot(null);
    }
  }, []);

  const rawSvg = useMemo(
    () =>
      renderAvatarSvg({
        name: target.seedName ?? target.name,
        avatar: target.id,
        shape: effectiveShape,
        colors,
        size: 128,
        motion: "auto",
        title: target.name,
      }),
    [target, effectiveShape, colors]
  );

  const snippet = useMemo(() => {
    const effectivePalette = colors;
    const seed = target.seedName ?? target.name;
    const nameJsx = effectivePalette ? ` name={${JSON.stringify(seed)}}` : "";
    const shapeAttr = effectiveShape !== "auto" ? ` shape="${effectiveShape}"` : "";
    const paletteJsx = effectivePalette ? ` colors={PALETTES.${effectivePalette}}` : "";
    const paletteHtml = effectivePalette ? ` colors="${effectivePalette}"` : "";
    const comp = SUBPATH_EXPORT_NAME[target.pack];
    const palImport = effectivePalette ? ", PALETTES" : "";

    if (tab === "react") {
      return `import { ${comp}${palImport} } from "@winkfold/avatars/${target.pack}";\n\n<${comp} avatar="${target.id}"${nameJsx}${shapeAttr}${paletteJsx} size={${selectedSize}} interactive />`;
    }

    if (tab === "rsc") {
      return `import { ${comp}${palImport} } from "@winkfold/avatars/server";\n\n<${comp} avatar="${target.id}"${nameJsx}${shapeAttr}${paletteJsx} size={${selectedSize}} />`;
    }

    if (tab === "html") {
      const nameHtml = effectivePalette
        ? ` name="${seed.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`
        : "";
      return `<script type="module">\n  import "@winkfold/avatars/web/register";\n</script>\n\n<winkfold-avatar avatar="${target.id}"${nameHtml}${shapeAttr}${paletteHtml} size="${selectedSize}" interactive></winkfold-avatar>`;
    }

    if (tab === "js") {
      const options = [
        `avatar: "${target.id}"`,
        effectivePalette ? `name: ${JSON.stringify(seed)}` : null,
        effectiveShape !== "auto" ? `shape: "${effectiveShape}"` : null,
        effectivePalette ? `colors: "${effectivePalette}"` : null,
        `size: ${selectedSize}`,
      ]
        .filter(Boolean)
        .join(", ");
      return `import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg({ ${options} });`;
    }

    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://winkfold.akoder.xyz";
    const svgUrl = origin + buildApiQuery(target, effectiveShape, palette, "svg", 128);
    const pngUrl = origin + buildApiQuery(target, effectiveShape, palette, "png", 128);
    return `<!-- SVG -->\n<img src="${svgUrl}" width="${selectedSize}" height="${selectedSize}" alt="${target.name}" />\n\n<!-- PNG -->\n<img src="${pngUrl}" width="${selectedSize}" height="${selectedSize}" alt="${target.name}" />`;
  }, [target, tab, effectiveShape, colors, palette, selectedSize]);

  const activeTabMeta = EXPORT_TABS.find((item) => item.id === tab) ?? EXPORT_TABS[0];

  const highlightedTokens = useMemo(
    () => highlightCode(snippet, activeTabMeta.language),
    [snippet, activeTabMeta.language]
  );

  const svgDownloadHref = buildApiQuery(target, effectiveShape, palette, "svg", 128, true);
  const pngDownloadHref = buildApiQuery(target, effectiveShape, palette, "png", 256, true);
  const githubSourceHref = `https://github.com/adityakodez/winkfold/blob/main/packages/avatars/assets/${target.pack}/animated/${target.slug}.svg`;

  const accentHex = resolved.color.toUpperCase();
  const usesPaintedPalette = target.pack === "bloom" && palette === "default";

  function handleDrawerDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (info.offset.y > 85 || info.velocity.y > 420) {
      onClose();
    }
  }

  return (
    <motion.div
      className="wf-inspector-backdrop"
      data-drawer={isMobile ? "true" : undefined}
      role="presentation"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.08 : 0.22, ease: EASE_OUT }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        className="wf-inspector-panel"
        data-drawer={isMobile ? "true" : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wf-inspector-title"
        drag={isMobile && !reducedMotion ? "y" : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.55 }}
        onDragEnd={isMobile ? handleDrawerDragEnd : undefined}
        initial={
          reducedMotion
            ? { opacity: 0 }
            : isMobile
              ? { y: "100%" }
              : { opacity: 0, scale: 0.94, y: 14 }
        }
        animate={
          reducedMotion
            ? { opacity: 1 }
            : isMobile
              ? { y: 0 }
              : { opacity: 1, scale: 1, y: 0 }
        }
        exit={
          reducedMotion
            ? { opacity: 0 }
            : isMobile
              ? { y: "100%" }
              : { opacity: 0, scale: 0.96, y: 8 }
        }
        transition={
          reducedMotion
            ? { duration: 0.1 }
            : isMobile
              ? { type: "spring", stiffness: 390, damping: 36, mass: 0.9 }
              : { type: "spring", stiffness: 420, damping: 32, mass: 0.85 }
        }
      >
        {/* Mobile Drawer Grab Handle */}
        {isMobile && (
          <div
            className="wf-inspector-drawer-handle-area"
            onPointerDown={(event) => {
              if (!reducedMotion) dragControls.start(event);
            }}
          >
            <span className="wf-inspector-drawer-handle" aria-hidden="true" />
          </div>
        )}

        <div className="wf-inspector-layout">
          {/* Left column (desktop) / Top showcase (mobile drawer) */}
          <div
            className="wf-inspector-stage"
            data-surface={surface}
            style={{ "--wf-inspector-accent": accentHex } as React.CSSProperties}
            onPointerDown={(event) => {
              if (!isMobile || reducedMotion) return;
              const targetEl = event.target;
              if (targetEl instanceof Element && targetEl.closest("button, a, svg")) return;
              dragControls.start(event);
            }}
          >
            <div className="wf-inspector-hero-wrap">
              <span className="wf-inspector-hero-glow" aria-hidden="true" />
              <motion.div
                key={`${target.id}-${effectiveShape}-${palette}`}
                className="wf-inspector-hero"
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.84, rotate: -3 }
                }
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1, rotate: 0 }
                }
                transition={
                  reducedMotion
                    ? { duration: 0.1 }
                    : { type: "spring", stiffness: 360, damping: 24, delay: 0.05 }
                }
              >
                <Avatar
                  key={`${target.id}-${reactionTick}`}
                  name={target.seedName ?? target.name}
                  avatar={target.id}
                  shape={effectiveShape}
                  colors={colors}
                  size={isMobile ? 88 : 112}
                  motion="auto"
                  interactive
                  reaction={target.pack === "profiles" ? reaction : undefined}
                  title={target.name}
                />
              </motion.div>
            </div>

            <div className="wf-inspector-sizes" role="group" aria-label="Preview sizes">
              {PREVIEW_SIZES.map((px, idx) => {
                const isSelected = selectedSize === px;
                return (
                  <motion.button
                    key={px}
                    type="button"
                    className="wf-inspector-size-item"
                    data-active={isSelected ? "true" : undefined}
                    aria-pressed={isSelected}
                    aria-label={`Use ${px}px in snippet`}
                    title={`Set snippet size to ${px}px`}
                    onClick={() => onSelectedSizeChange(px)}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { duration: 0.24, delay: 0.08 + idx * 0.03, ease: EASE_OUT }
                    }
                  >
                    <span className="wf-inspector-size-avatar">
                      <Avatar
                        name={target.seedName ?? target.name}
                        avatar={target.id}
                        shape={effectiveShape}
                        colors={colors}
                        size={px}
                        motion="hover"
                        role="presentation"
                        tabIndex={-1}
                      />
                    </span>
                    <span className="wf-inspector-size-label">{px}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Right column: header, actions, Winkfold pill switcher, Winkfold code tray, details */}
          <motion.div
            className="wf-inspector-main"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.04, ease: EASE_OUT }
            }
          >
            {!isMobile && (
              <button
                type="button"
                className="wf-inspector-close"
                onClick={onClose}
                aria-label="Close dialog"
              >
                <CloseIcon />
              </button>
            )}

            <div className="wf-inspector-head">
              <div className="wf-inspector-breadcrumb">
                <span>{PACK_LABELS[target.pack]}</span>
                <ChevronRightIcon />
                <span className="wf-inspector-slug">{target.slug}</span>
              </div>

              <div className="wf-inspector-title-row">
                <div className="wf-inspector-title-group">
                  <h3 id="wf-inspector-title" className="wf-inspector-title">
                    {target.name}
                  </h3>
                  <button
                    type="button"
                    className="wf-inspector-id-copy"
                    data-copied={copiedSlot === "id" ? "true" : undefined}
                    onClick={() => copyValue("id", target.id)}
                    title={copiedSlot === "id" ? "Copied ID" : `Copy "${target.id}"`}
                    aria-label={`Copy avatar ID ${target.id}`}
                  >
                    {copiedSlot === "id" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                  </button>
                </div>

                {usesPaintedPalette ? (
                  <span
                    className="wf-inspector-color-swatch wf-inspector-color-swatch-static"
                    title="Bloom painted gradient palette"
                  >
                    <span className="wf-inspector-color-dot wf-inspector-color-dot-bloom" aria-hidden="true" />
                    <span>Painted</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="wf-inspector-color-swatch"
                    data-copied={copiedSlot === "color" ? "true" : undefined}
                    onClick={() => copyValue("color", accentHex)}
                    title={copiedSlot === "color" ? `Copied ${accentHex}` : `Copy ${accentHex}`}
                    aria-label={`Copy color ${accentHex}`}
                  >
                    <span
                      className="wf-inspector-color-dot"
                      style={{ background: accentHex }}
                      aria-hidden="true"
                    />
                    <span>{copiedSlot === "color" ? "Copied" : accentHex}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Primary CTA + Secondary Action Row */}
            <div className="wf-inspector-actions">
              <button
                type="button"
                className="wf-inspector-primary-btn"
                data-copied={copiedSlot === "svg" ? "true" : undefined}
                onClick={() => copyValue("svg", rawSvg)}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {copiedSlot === "svg" ? (
                    <motion.span
                      key="copied"
                      className="wf-inspector-btn-inner"
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.14, ease: EASE_OUT }}
                    >
                      <CheckIcon size={15} />
                      <span>Copied SVG</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      className="wf-inspector-btn-inner"
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.14, ease: EASE_OUT }}
                    >
                      <CopyIcon size={15} />
                      <span>Copy SVG</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>

              <div className="wf-inspector-secondary-row">
                <a href={svgDownloadHref} download className="wf-inspector-action-btn">
                  <DownloadIcon />
                  <span>SVG</span>
                </a>
                <a href={pngDownloadHref} download className="wf-inspector-action-btn">
                  <DownloadIcon />
                  <span>PNG</span>
                </a>
                <a
                  href={githubSourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wf-inspector-action-icon-btn"
                  title="View source SVG on GitHub"
                  aria-label="View source SVG on GitHub"
                >
                  <GitHubIcon />
                </a>
              </div>
            </div>

            {/* Winkfold Tactile Pill Switcher + Winkfold Nested Tray CodeBlock */}
            <div className="wf-inspector-export">
              <div className="wf-inspector-tabs" role="tablist" aria-label="Export format">
                {EXPORT_TABS.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className="wf-inspector-tab"
                      data-active={active ? "true" : undefined}
                      onClick={() => {
                        onTabChange(item.id);
                        if (copiedSlot === "snippet") setCopiedSlot(null);
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="wf-inspector-active-tab"
                          className="wf-inspector-tab-bg"
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { duration: 0.22, ease: EASE_OUT }
                          }
                        />
                      )}
                      <span className="wf-inspector-tab-label">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="wf-code-tray wf-inspector-code-tray"
                data-copied={copiedSlot === "snippet" ? "true" : undefined}
              >
                <div className="wf-code-header">
                  <div className="wf-code-lang">
                    <LanguageLogo language={activeTabMeta.language} />
                    <span className="wf-code-lang-name">{activeTabMeta.codeLabel}</span>
                    {activeTabMeta.filename && (
                      <>
                        <span className="wf-code-lang-dot" aria-hidden="true">
                          ·
                        </span>
                        <span className="wf-code-filename">{activeTabMeta.filename}</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    className="wf-code-copy"
                    onClick={() => copyValue("snippet", snippet)}
                    aria-label={
                      copiedSlot === "snippet"
                        ? "Copied to clipboard"
                        : `Copy ${activeTabMeta.label} snippet`
                    }
                    title={copiedSlot === "snippet" ? "Copied" : "Copy code"}
                  >
                    <span className="wf-code-copy-icon" aria-hidden="true">
                      <svg className="wf-code-copy-sheets" viewBox="0 0 18 18" fill="none">
                        <rect x="6" y="6" width="9" height="9" rx="1.75" />
                        <path d="M11.5 3.75A1.75 1.75 0 0 0 9.75 2H4a2 2 0 0 0-2 2v5.75a1.75 1.75 0 0 0 1.75 1.75" />
                      </svg>
                      <svg className="wf-code-copy-check" viewBox="0 0 18 18" fill="none">
                        <path d="m4 9.25 3.25 3.25L14 5.75" />
                      </svg>
                    </span>
                  </button>
                </div>

                <div className="wf-code-card">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.pre
                      key={`${tab}-${selectedSize}`}
                      className="wf-code-pre wf-inspector-code"
                      tabIndex={0}
                      role="group"
                      aria-label={`${activeTabMeta.label} code`}
                      initial={reducedMotion ? false : { opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -2 }}
                      transition={{ duration: reducedMotion ? 0 : 0.13, ease: EASE_OUT }}
                    >
                      <code className="wf-code-body">
                        {highlightedTokens
                          ? highlightedTokens.map((token, index) =>
                              token.type === "plain" ? (
                                <span key={index}>{token.value}</span>
                              ) : (
                                <span key={index} className={`wf-tok-${token.type}`}>
                                  {token.value}
                                </span>
                              )
                            )
                          : snippet}
                      </code>
                    </motion.pre>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Bottom Collapsible Details / Surface / Reactions */}
            <div className="wf-inspector-details">
              <button
                type="button"
                className="wf-inspector-details-toggle"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((open) => !open)}
              >
                <span>
                  {target.pack === "profiles" ? "Details & reactions" : "Details"}
                </span>
                <ChevronRightIcon rotated={detailsOpen} />
              </button>

              <AnimatePresence initial={false}>
                {detailsOpen && (
                  <motion.div
                    key="details-body"
                    className="wf-inspector-details-body"
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: reducedMotion ? 0.08 : 0.2, ease: EASE_OUT }}
                  >
                    <div className="wf-inspector-details-inner">
                      <div className="wf-inspector-details-row">
                        <span className="wf-inspector-details-label">Stage</span>
                        <div className="wf-inspector-inline-options" role="group" aria-label="Preview surface">
                          {(["auto", "light", "dark"] as const).map((mode, index) => (
                            <span key={mode} className="wf-inspector-inline-item">
                              {index > 0 && (
                                <span aria-hidden="true" className="wf-inspector-sep">
                                  ·
                                </span>
                              )}
                              <button
                                type="button"
                                className="wf-inspector-inline-opt"
                                data-active={surface === mode ? "true" : undefined}
                                onClick={() => onSurfaceChange(mode)}
                              >
                                {mode}
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>

                      {target.pack === "profiles" && (
                        <div className="wf-inspector-details-row">
                          <span className="wf-inspector-details-label">Reaction</span>
                          <div className="wf-inspector-inline-options" role="group" aria-label="Test profile reactions">
                            {REACTIONS.map((item, index) => (
                              <span key={item} className="wf-inspector-inline-item">
                                {index > 0 && (
                                  <span aria-hidden="true" className="wf-inspector-sep">
                                    ·
                                  </span>
                                )}
                                <button
                                  type="button"
                                  className="wf-inspector-inline-opt"
                                  data-active={reaction === item ? "true" : undefined}
                                  onClick={() => {
                                    setReaction(item);
                                    setReactionTick((n) => n + 1);
                                  }}
                                >
                                  {item}
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="wf-inspector-meta-line">
                        <span>{target.pack}</span>
                        <span aria-hidden="true" className="wf-inspector-sep">·</span>
                        <span>{effectiveShape}</span>
                        <span aria-hidden="true" className="wf-inspector-sep">·</span>
                        <span>
                          {palette !== "default"
                            ? `${palette} (${PALETTES[palette].length})`
                            : usesPaintedPalette
                              ? "painted"
                              : "default palette"}
                        </span>
                        <span aria-hidden="true" className="wf-inspector-sep">·</span>
                        <span>animated svg</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AvatarInspector({
  target,
  shape,
  palette,
  onClose,
}: {
  target: InspectorTarget | null;
  shape: AvatarShape;
  palette: PaletteName | "default";
  onClose: () => void;
}) {
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getMobileServerSnapshot
  );
  const [tab, setTab] = useState<ExportTab>("react");
  const [selectedSize, setSelectedSize] = useState<(typeof PREVIEW_SIZES)[number]>(48);
  const [surface, setSurface] = useState<SurfaceMode>("auto");

  return (
    <AnimatePresence>
      {target ? (
        <AvatarInspectorDialog
          key={`${target.id}-${target.shapeOverride ?? shape}`}
          target={target}
          shape={shape}
          palette={palette}
          tab={tab}
          onTabChange={setTab}
          selectedSize={selectedSize}
          onSelectedSizeChange={setSelectedSize}
          surface={surface}
          onSurfaceChange={setSurface}
          isMobile={isMobile}
          onClose={onClose}
        />
      ) : null}
    </AnimatePresence>
  );
}
