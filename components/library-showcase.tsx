"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Avatar from "@winkfold/avatars";
import {
  resolveAvatar,
  type AvatarPack,
  type AvatarShape,
} from "@winkfold/avatars/core";
import CodeBlock from "./code-block";
import { TryNameLabel } from "./docs-demos";
import PackSponsorCard from "./pack-sponsor-card";
import { SponsorSlot } from "./sponsor-pill";
import { PACKS } from "@/lib/avatar-packs";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";

export interface LibraryAvatarItem {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const SHAPES: readonly {
  readonly id: AvatarShape;
  readonly label: string;
  readonly title: string;
  readonly tooltip: string;
}[] = [
  { id: "auto", label: "auto", title: "Auto", tooltip: "Auto (native silhouettes)" },
  { id: "circle", label: "circle", title: "Circle", tooltip: "Circle" },
  { id: "squircle", label: "squircle", title: "Squircle", tooltip: "Squircle" },
  { id: "square", label: "square", title: "Square", tooltip: "Square" },
];

const SAMPLE_NAMES = [
  "Maria Mitchell",
  "Ada Lovelace",
  "Alan Turing",
  "Katherine Johnson",
  "Grace Hopper",
  "Hedy Lamarr",
  "Mary Edwards",
  "Alice Paul",
] as const;

const FALLBACK_NAME = "Maria Mitchell";

function toJsxAttr(value: string) {
  return /["\\{}]/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`;
}

function buildZipHref(pack: AvatarPack | "all", shape: AvatarShape): string {
  const params = new URLSearchParams({ pack });
  if (shape !== "auto") {
    params.set("shape", shape);
  }
  return `/api/avatars/zip?${params.toString()}`;
}

function buildSingleSvgHref(avatarId: string, shape: AvatarShape): string {
  const params = new URLSearchParams({
    avatar: avatarId,
    size: "128",
    motion: "auto",
    download: "1",
  });
  if (shape !== "auto") {
    params.set("shape", shape);
  }
  return `/api/avatar?${params.toString()}`;
}

function buildAvatarSnippet(avatarId: string, shape: AvatarShape): string {
  const parts = [`avatar="${avatarId}"`];
  if (shape !== "auto") parts.push(`shape="${shape}"`);
  parts.push("interactive");
  return `<Avatar ${parts.join(" ")} />`;
}

function ShapeGlyph({ shape }: { shape: AvatarShape }) {
  if (shape === "circle") {
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-lib-shape-glyph">
        <circle cx="8" cy="8" r="5.75" />
      </svg>
    );
  }
  if (shape === "squircle") {
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-lib-shape-glyph">
        <rect x="2.25" y="2.25" width="11.5" height="11.5" rx="3.75" />
      </svg>
    );
  }
  if (shape === "square") {
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-lib-shape-glyph">
        <rect x="2.5" y="2.5" width="11" height="11" rx="0.75" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-lib-shape-glyph">
      <path d="M8 1.75c1.9 0 2.5 1.35 3.9 2.35 1.4 1 2.45 1.65 2.35 3.9-.1 2.25-1.4 2.65-2.35 3.9-.95 1.25-1.8 2.35-3.9 2.35s-2.95-1.1-3.9-2.35C3.15 10.65 1.85 10.25 1.75 8c-.1-2.25.95-2.9 2.35-3.9 1.4-1 2-2.35 3.9-2.35Z" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 2.5v7.25M5 7.25 8 10.25l3-3M2.75 11.75v1a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-1" />
    </svg>
  );
}

export default function LibraryShowcase({
  itemsByPack,
  totalCount,
  toc,
  titleSponsor,
  packSponsors,
}: {
  itemsByPack: Record<AvatarPack, readonly LibraryAvatarItem[]>;
  totalCount: number;
  toc: React.ReactNode;
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const reducedMotion = useReducedMotion();
  const [rawName, setRawName] = useState(FALLBACK_NAME);
  const [selectedPack, setSelectedPack] = useState<AvatarPack>("blocks");
  const [shape, setShape] = useState<AvatarShape>("auto");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [locatedId, setLocatedId] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const locateTimerRef = useRef<number | undefined>(undefined);

  const activeName = rawName.trim() || FALLBACK_NAME;

  useEffect(() => {
    return () => {
      window.clearTimeout(copyTimerRef.current);
      window.clearTimeout(locateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeCardId) return;
    function handleOutsidePointer(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest(`[data-avatar-card="${activeCardId}"]`)) {
        return;
      }
      setActiveCardId(null);
    }
    document.addEventListener("pointerdown", handleOutsidePointer, true);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer, true);
  }, [activeCardId]);

  const matchedByPack = useMemo(() => {
    const map = {} as Record<AvatarPack, ReturnType<typeof resolveAvatar>>;
    for (const pack of PACKS) {
      map[pack.id] = resolveAvatar({
        name: activeName,
        variant: pack.id,
        shape,
      });
    }
    return map;
  }, [activeName, shape]);

  function handleShuffleName() {
    const nextIndex = (sampleIndex + 1) % SAMPLE_NAMES.length;
    setSampleIndex(nextIndex);
    setRawName(SAMPLE_NAMES[nextIndex]);
  }

  async function handleCopySnippet(id: string, snippet: string) {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedId(id);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }

  function scrollToAvatar(avatarId: string) {
    const el = document.getElementById(`avatar-${avatarId.replace("/", "-")}`);
    if (!el) return;
    el.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "center",
    });
    setLocatedId(avatarId);
    window.clearTimeout(locateTimerRef.current);
    locateTimerRef.current = window.setTimeout(() => setLocatedId(null), 900);
  }

  const selectedMatch = matchedByPack[selectedPack];
  const activeShapeMeta = SHAPES.find((option) => option.id === shape) ?? SHAPES[0];
  const playgroundCode = [
    `<Avatar name=${toJsxAttr(activeName)} variant="${selectedPack}"`,
    shape !== "auto" ? ` shape="${shape}"` : "",
    " interactive />",
  ].join("");

  return (
    <>
      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Library</h1>
          <div className="wf-docs-subtitle-row">
            <span>{totalCount} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">
              ·
            </span>
            <span>4 packs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">
              ·
            </span>
            <span>animated &amp; still</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <Link href="/sponsor" className="wf-docs-link">Sponsor a pack</Link>
          </div>
        </div>

        <p className="wf-docs-summary">
          Browse every avatar across Doodles, Blocks, Profiles, and Bloom.
          Download{" "}
          <a
            href={buildZipHref("all", shape)}
            download
            className="wf-docs-link"
          >
            all {totalCount} SVGs (.zip)
          </a>{" "}
          or jump to the{" "}
          <Link href="/docs" className="wf-docs-link">
            docs
          </Link>
          .
        </p>

        <div className="wf-docs-intro-sponsor">
          <SponsorSlot
            sponsor={titleSponsor}
            href="/sponsor/checkout/title"
            label={titleSponsor ? "Sponsor" : "Title sponsor"}
            placeholder="Your brand"
            placeholderTagline="A short one-line tagline about what you’re building."
            hint="Become the Title Sponsor · $49 for 3 months"
            variant="banner"
          />
        </div>
      </header>

      <div className="wf-docs-sections">
        {toc}

        {/* Try a name */}
        <section
          id="try-a-name"
          className="wf-docs-section wf-lib-try-section"
          aria-label="Try a name"
        >
          <div className="wf-docs-try">
            <div className="wf-docs-try-input-wrap">
              <TryNameLabel htmlFor="wf-lib-name-input" />

              <div className="wf-lib-input-row">
                <input
                  id="wf-lib-name-input"
                  type="text"
                  className="wf-docs-try-input wf-lib-name-input"
                  value={rawName}
                  onChange={(event) => setRawName(event.target.value)}
                  placeholder="Type any name, email, or user ID…"
                  aria-label="Avatar name"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={64}
                />
                <button
                  type="button"
                  className="wf-lib-shuffle-btn"
                  onClick={handleShuffleName}
                  title="Try another sample name"
                  aria-label="Try another sample name"
                >
                  <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                    <path d="M2.75 5.25h2.1c1.2 0 2.05.6 2.85 1.85l2.6 3.8c.8 1.25 1.65 1.85 2.85 1.85h2.1M13 3.25l2.25 2L13 7.25M13 10.75l2.25 2L13 14.75M2.75 12.75h2.1c.95 0 1.7-.4 2.35-1.15M10.8 6.4c.65-.75 1.4-1.15 2.35-1.15h2.1" />
                  </svg>
                  <span>Shuffle</span>
                </button>
              </div>
            </div>

            {/* Deterministic preview across all 4 variants */}
            <div
              className="wf-lib-name-grid"
              role="group"
              aria-label="Deterministic avatars for entered name"
            >
              {PACKS.map((pack) => {
                const resolved = matchedByPack[pack.id];
                const isSelected = selectedPack === pack.id;
                const packSponsor = packSponsors[pack.id];
                return (
                  <div
                    key={pack.id}
                    className="wf-lib-name-slot"
                    data-active={isSelected ? "true" : undefined}
                  >
                    <button
                      type="button"
                      className="wf-docs-preview-item wf-docs-try-pick wf-lib-name-pick"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedPack(pack.id)}
                    >
                      <span className="wf-docs-try-avatar">
                        <Avatar
                          name={activeName}
                          variant={pack.id}
                          shape={shape}
                          size={60}
                          motion="auto"
                          interactive
                        />
                      </span>
                      <span className="wf-lib-name-meta">
                        <span className="wf-docs-caption wf-lib-name-pack">
                          {pack.label}
                        </span>
                        <span className="wf-lib-name-char">{resolved.name}</span>
                      </span>
                    </button>
                    <div className="wf-lib-name-links">
                      <button
                        type="button"
                        className="wf-lib-mini-link"
                        onClick={() => scrollToAvatar(resolved.id)}
                      >
                        locate
                      </button>
                      <span aria-hidden="true" className="wf-docs-subtitle-sep">
                        ·
                      </span>
                      <a
                        href={buildSingleSvgHref(resolved.id, shape)}
                        download
                        className="wf-lib-mini-link"
                      >
                        svg
                      </a>
                    </div>
                    <SponsorSlot
                      sponsor={packSponsor}
                      href={`/sponsor/checkout/${pack.id}`}
                      label={packSponsor ? "by" : ""}
                      placeholder="Your brand"
                      hint={`Sponsor ${pack.label} · $9 / month`}
                      variant="compact"
                      className="wf-lib-name-sponsor"
                    />
                  </div>
                );
              })}
            </div>

            <div className="wf-lib-snippet-row">
              <div className="wf-lib-snippet-code">
                <CodeBlock language="tsx" code={playgroundCode} compact />
              </div>
              <a
                href={buildSingleSvgHref(selectedMatch.id, shape)}
                download
                className="wf-lib-action-btn"
                title={`Download ${selectedMatch.name} SVG`}
              >
                <span className="wf-lib-action-card">
                  <DownloadIcon />
                  <span>SVG</span>
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* Shape adaptation static comparison table */}
        <section className="wf-docs-section" aria-labelledby="shapes">
          <h2 id="shapes" className="wf-docs-section-title">
            Shapes
          </h2>

          <div
            className="wf-lib-matrix"
            role="table"
            aria-label="Shape adaptation across packs"
          >
            <div className="wf-lib-matrix-head" role="row">
              <span className="wf-lib-matrix-corner" role="columnheader">
                Pack
              </span>
              {SHAPES.map((option) => (
                <span
                  key={option.id}
                  className="wf-lib-matrix-col"
                  role="columnheader"
                >
                  {option.label}
                </span>
              ))}
            </div>

            <div className="wf-lib-matrix-rows" role="rowgroup">
              {PACKS.map((pack) => (
                <div key={pack.id} className="wf-lib-matrix-row" role="row">
                  <div className="wf-lib-matrix-label" role="rowheader">
                    <a href={`#${pack.id}`} className="wf-lib-matrix-pack">
                      {pack.label}
                    </a>
                  </div>
                  <div className="wf-lib-matrix-cells">
                    {SHAPES.map((option) => (
                      <div
                        key={option.id}
                        className="wf-lib-matrix-cell"
                        role="cell"
                      >
                        <Avatar
                          avatar={pack.sampleId}
                          shape={option.id}
                          size={48}
                          motion="hover"
                        />
                        <span className="wf-lib-matrix-cell-caption">
                          {option.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dedicated section for each of the 4 avatar packs */}
        {PACKS.map((pack) => {
          const items = itemsByPack[pack.id];
          const zipHref = buildZipHref(pack.id, shape);
          const sponsor = packSponsors[pack.id];
          const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;

          return (
            <section
              key={pack.id}
              className="wf-docs-section"
              aria-labelledby={pack.id}
            >
              <div className="wf-lib-pack-head">
                <div className="wf-lib-pack-title-row">
                  <h2 id={pack.id} className="wf-docs-section-title">
                    {pack.label}
                  </h2>
                  <span className="wf-docs-prop-default">
                    {items.length} {pack.unit}
                  </span>
                  <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
                  <SponsorSlot
                    sponsor={sponsor}
                    href={`/sponsor/checkout/${pack.id}`}
                    label={activeSponsor ? "by" : ""}
                    placeholder="Your brand"
                    hint={`Sponsor ${pack.label} · $9 / month`}
                    variant="bare"
                  />
                </div>

                <a
                  href={zipHref}
                  download
                  className="wf-lib-zip-btn"
                  title={`Download ${pack.label} pack (${items.length} SVGs · ${shape})`}
                  aria-label={`Download ${pack.label} pack as ZIP (${items.length} SVGs, ${shape} shape)`}
                >
                  <DownloadIcon />
                  <span>Download ZIP</span>
                </a>
              </div>

              <ul className="wf-lib-grid" aria-label={`${pack.label} avatars`}>
                {activeSponsor && (
                  <PackSponsorCard
                    pack={pack.id}
                    packLabel={pack.label}
                    sponsor={activeSponsor}
                  />
                )}
                {items.map((item) => {
                  const isCopied = copiedId === item.id;
                  const isLocated = locatedId === item.id;
                  const isActive = activeCardId === item.id;
                  const snippet = buildAvatarSnippet(item.id, shape);
                  const svgHref = buildSingleSvgHref(item.id, shape);

                  return (
                    <li
                      key={item.id}
                      id={`avatar-${item.id.replace("/", "-")}`}
                      className="wf-lib-card"
                      data-avatar-card={item.id}
                      data-active={isActive ? "true" : undefined}
                      data-copied={isCopied ? "true" : undefined}
                      data-located={isLocated ? "true" : undefined}
                      onPointerUp={(event) => {
                        if (event.pointerType === "mouse") return;
                        const target = event.target;
                        if (target instanceof Element && target.closest(".wf-lib-card-actions")) {
                          return;
                        }
                        setActiveCardId((curr) => (curr === item.id ? null : item.id));
                      }}
                    >
                      <div className="wf-lib-card-stage">
                        <Avatar
                          avatar={item.id}
                          shape={shape}
                          size={56}
                          motion="hover"
                          interactive
                          title={item.name}
                        />
                      </div>

                      <span className="wf-docs-caption wf-lib-card-name">
                        {item.name}
                      </span>

                      <div className="wf-lib-card-actions">
                        <button
                          type="button"
                          className="wf-lib-mini-link"
                          data-copied={isCopied ? "true" : undefined}
                          onClick={() => handleCopySnippet(item.id, snippet)}
                          title={
                            isCopied
                              ? "Copied JSX"
                              : `Copy JSX for ${item.name}`
                          }
                          aria-label={`Copy JSX for ${item.name}`}
                        >
                          {isCopied ? "copied" : "copy"}
                        </button>
                        <span aria-hidden="true" className="wf-docs-subtitle-sep">
                          ·
                        </span>
                        <a
                          href={svgHref}
                          download
                          className="wf-lib-mini-link"
                          title={`Download ${item.name} SVG`}
                          aria-label={`Download ${item.name} SVG`}
                        >
                          svg
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="wf-lib-shape-dock-wrap">
        <div className="wf-lib-shape-dock">
          <span className="wf-lib-shape-dock-label" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={activeShapeMeta.id}
                className="wf-lib-shape-dock-label-text"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: reducedMotion ? 0.08 : 0.14, ease: EASE_OUT }}
              >
                {activeShapeMeta.title}
              </motion.span>
            </AnimatePresence>
          </span>
          <div
            className="wf-lib-shape-switch"
            role="radiogroup"
            aria-label="Avatar shape"
          >
            {SHAPES.map((option) => {
              const active = shape === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={option.tooltip}
                  title={option.tooltip}
                  className="wf-lib-shape-pill"
                  data-active={active ? "true" : undefined}
                  onClick={() => setShape(option.id)}
                >
                  {active && (
                    <motion.span
                      layoutId="wf-lib-shape-indicator"
                      className="wf-lib-shape-pill-bg"
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.22, ease: EASE_OUT }
                      }
                    />
                  )}
                  <span className="wf-lib-shape-pill-content">
                    <ShapeGlyph shape={option.id} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <span className="wf-docs-sr" aria-live="polite">
        {copiedId ? "Avatar JSX copied to clipboard" : ""}
      </span>
    </>
  );
}
