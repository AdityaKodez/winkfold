"use client";

import dynamic from "next/dynamic";
import AskChatGPT from "@/components/ask-chatgpt";
import IntentLink from "@/components/intent-link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ALL_AVATAR_ART as ALL_AVATARS,
  type AvatarPack, type AvatarShape,
} from "@winkfold/avatars/art";
import InteractiveAvatarZone from "./interactive-avatar-zone";
import { buildAvatarHref, buildZipHref, toJsxAttr } from "@/lib/avatar-api";
import { PACKS, LIBRARY_PACKS, avatarAnchorId, randomAvatarIndex } from "@/lib/avatar-packs";
import { packPlacements } from "@/lib/sponsor-placements";
import { copyText } from "@/lib/clipboard";
import { useLibraryDisplaySession } from "@/lib/library-session";
import { paletteColors, paletteJsx, type PaletteSelection } from "@/lib/library-palettes";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";
import type { InspectorTarget, OpenInspector } from "./avatar-inspector";
import { DocsToc } from "./docs-toc";
import HarvestGarden from "./harvest-garden";
import { animateDownload, DownloadIcon } from "./icons";
import PackSponsorCard from "./pack-sponsor-card";
import { SponsorSlot } from "./sponsor-pill";
import { GridAvatar, itemsByPack, type LibraryAvatarItem } from "./library-grid-avatar";
import LibraryShapeDock from "./library-shape-dock";

let inspectorPreload: Promise<unknown> | null = null;
function preloadInspector() {
  inspectorPreload ??= import("./avatar-inspector");
}
const AvatarInspector = dynamic(() => import("./avatar-inspector"), { ssr: false });

const sponsorPackIds = new Set(packPlacements.map(pack => pack.id));
const totalCount = ALL_AVATARS.length;

function linkedAvatar() {
  const { hash } = window.location;
  if (!hash.startsWith("#avatar-")) return;
  return ALL_AVATARS.find(item => avatarAnchorId(item.id) === hash.slice(1));
}

function buildAvatarSnippet(avatarId: string, name: string, shape: AvatarShape, palette: PaletteSelection): string {
  const parts = [`avatar="${avatarId}"`];
  if (shape !== "auto") parts.push(`shape="${shape}"`);
  if (palette !== "default") parts.push(`name=${toJsxAttr(name)}${paletteJsx(paletteColors(palette))}`);
  parts.push("interactive");
  return `<Avatar ${parts.join(" ")} />`;
}

const LibraryAvatarCard = memo(function LibraryAvatarCard({
  item, shape, palette, isCopied, onInspect, onCopy,
}: {
  item: LibraryAvatarItem;
  shape: AvatarShape;
  palette: PaletteSelection;
  isCopied: boolean;
  onInspect: OpenInspector;
  onCopy: (id: string, snippet: string) => void;
}) {
  const svgHref = buildAvatarHref({ avatar: item.id, shape, palette, download: true, name: item.name });

  return (
    <li
      id={avatarAnchorId(item.id)}
      className="wf-lib-card"
      data-avatar-card={item.id}
      data-copied={isCopied ? "true" : undefined}
    >
      <button
        type="button"
        className="wf-lib-card-stage wf-lib-avatar-trigger"
        onPointerEnter={preloadInspector}
        onFocus={preloadInspector}
        onClick={event => onInspect(item, event.currentTarget)}
        aria-label={`Open ${item.name} details`}
        title={`View ${item.name}`}
      >
        <GridAvatar
          name={item.name}
          avatar={item.id}
          shape={shape}
          palette={palette}
          colors={paletteColors(palette)}
          size={56}
          interactive
          title={item.name}
          idPrefix={`wf-c${item.index}`}
        />
      </button>
      <span className="wf-docs-caption wf-lib-card-name">{item.name}</span>
      <div className="wf-lib-card-actions">
        <button
          type="button"
          className="wf-lib-mini-link"
          data-copied={isCopied ? "true" : undefined}
          onClick={() => onCopy(item.id, buildAvatarSnippet(item.id, item.name, shape, palette))}
          title={isCopied ? "Copied JSX" : `Copy JSX for ${item.name}`}
          aria-label={`Copy JSX for ${item.name}`}
        >
          {isCopied ? "copied" : "copy"}
        </button>
        <span aria-hidden="true" className="wf-docs-subtitle-sep">·</span>
        <a href={svgHref} download className="wf-lib-mini-link" title={`Download ${item.name} SVG`} aria-label={`Download ${item.name} SVG`}>
          svg
        </a>
      </div>
    </li>
  );
});

const LibraryPackSection = memo(function LibraryPackSection({
  pack, items, sponsor, shape, palette, copiedId, onInspect, onCopy, sectionRef,
}: {
  pack: (typeof PACKS)[number];
  items: readonly LibraryAvatarItem[];
  sponsor?: Sponsor;
  shape: AvatarShape;
  palette: PaletteSelection;
  copiedId: string | null;
  onInspect: OpenInspector;
  onCopy: (id: string, snippet: string) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}) {
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  return (
    <section ref={sectionRef} data-pack-section={pack.id} className="wf-docs-section" aria-labelledby={pack.id}>
      <div className="wf-lib-pack-head">
        <div className="wf-lib-pack-title-row">
          <h2 id={pack.id} className="wf-docs-section-title"><IntentLink href={`/library/${pack.id}`} className="wf-lib-pack-title-link">{pack.label}</IntentLink></h2>
          <span className="wf-docs-prop-default">{items.length} {pack.unit}</span>
          {(activeSponsor || sponsorPackIds.has(pack.id)) && (
            <>
              <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
              <SponsorSlot
                sponsor={sponsor}
                href={`/sponsor/checkout/${pack.id}`}
                label={activeSponsor ? "by" : ""}
                placeholder="Your brand"
                hint={`Sponsor ${pack.label} · $9 / month`}
                variant="bare"
              />
            </>
          )}
        </div>
        <a
          href={buildZipHref(pack.id, shape, palette)}
          download
          onClick={animateDownload}
          className="wf-lib-zip-btn"
          title={`Download ${pack.label} pack (${items.length} SVGs · ${shape})`}
          aria-label={`Download ${pack.label} pack as ZIP (${items.length} SVGs, ${shape} shape)`}
        >
          <DownloadIcon />
          <span className="wf-lib-zip-label"><span className="wf-lib-zip-label-prefix">Download </span>ZIP</span>
        </a>
      </div>
      <InteractiveAvatarZone>
        <ul className="wf-lib-grid" aria-label={`${pack.label} avatars`}>
          {activeSponsor && <PackSponsorCard pack={pack.id} packLabel={pack.label} sponsor={activeSponsor} />}
          {items.map((item) => (
            <LibraryAvatarCard
              key={item.id}
              item={item}
              shape={shape}
              palette={palette}
              isCopied={copiedId === item.id}
              onInspect={onInspect}
              onCopy={onCopy}
            />
          ))}
        </ul>
      </InteractiveAvatarZone>
    </section>
  );
});

export default function LibraryShowcase({
  titleSponsor, packSponsors,
}: {
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const { shape, palette, selectedShape, selectedPalette } = useLibraryDisplaySession();
  const [sectionId, setSectionId] = useState("");
  const [packShapes, setPackShapes] = useState(() =>
    Object.fromEntries(PACKS.map(pack => [pack.id, selectedShape]))
  );
  const packNodesRef = useRef<Partial<Record<AvatarPack, HTMLElement>>>({});
  const visiblePacksRef = useRef<Set<AvatarPack>>(new Set([LIBRARY_PACKS[0].id]));
  const prevShapeRef = useRef<AvatarShape>(selectedShape);

  // Stable refs let memoized sections skip renders when a different pack changes.
  const sectionRefs = useMemo(() => Object.fromEntries(PACKS.map(({ id }) => [
    id,
    (el: HTMLElement | null) => {
      if (el) packNodesRef.current[id] = el;
      else delete packNodesRef.current[id];
    },
  ])), []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const vis = visiblePacksRef.current;
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) delete el.dataset.wfOffscreen;
          else el.dataset.wfOffscreen = "true";
          const id = el.dataset.packSection as AvatarPack | undefined;
          if (!id) continue;
          if (entry.isIntersecting) vis.add(id);
          else vis.delete(id);
        }
        if (!vis.size) vis.add(LIBRARY_PACKS[0].id);
      },
      { rootMargin: "300px 0px" }
    );
    for (const pack of PACKS) {
      const node = packNodesRef.current[pack.id];
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  // Visible packs render selectedShape before first paint; offscreen packs drain after paint, 1 per frame.
  useLayoutEffect(() => {
    if (prevShapeRef.current === selectedShape) return;
    prevShapeRef.current = selectedShape;
    const visible = visiblePacksRef.current;
    setPackShapes((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of visible) {
        if (prev[id] !== selectedShape) { next[id] = selectedShape; changed = true; }
      }
      return changed ? next : prev;
    });
    const remaining = LIBRARY_PACKS.map((p) => p.id).filter((id) => !visible.has(id));
    if (!remaining.length) return;
    let rafId = 0;
    let timerId = 0;
    let cursor = 0;
    const flushNext = () => {
      const id = remaining[cursor++];
      if (!id) return;
      setPackShapes((prev) => (prev[id] === selectedShape ? prev : { ...prev, [id]: selectedShape }));
      if (cursor < remaining.length) rafId = window.requestAnimationFrame(flushNext);
    };
    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(flushNext, 0);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [selectedShape]);


  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inspected, setInspected] = useState<InspectorTarget | null>(null);
  const [inspectorSession, setInspectorSession] = useState(0);
  const copyTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  const handleCopySnippet = useCallback(async (id: string, snippet: string) => {
    try {
      await copyText(snippet);
      setCopiedId(id);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }, []);

  const inspectorOpener = useRef<HTMLButtonElement | null>(null);
  const inspectorScrollY = useRef<number | null>(null);
  const showInspector = useCallback((target: InspectorTarget) => {
    inspectorScrollY.current = window.history.state?.wfInspectorScrollY ?? null;
    setInspectorSession((session) => session + 1);
    setInspected(target);
  }, []);

  const openInspector = useCallback<OpenInspector>((target, opener) => {
    inspectorOpener.current = opener;
    const hash = `#${avatarAnchorId(target.id)}`;
    if (linkedAvatar()) window.history.replaceState(window.history.state, "", hash);
    else window.history.pushState({ wfInspectorScrollY: window.scrollY }, "", hash);
    showInspector(target);
  }, [showInspector]);

  const lastRoll = useRef(-1);
  function rollAvatar(button: HTMLButtonElement) {
    lastRoll.current = randomAvatarIndex(totalCount, lastRoll.current);
    openInspector(ALL_AVATARS[lastRoll.current], button);
  }

  const closeInspector = useCallback(() => {
    // Only go back for entries we pushed. Shared links may have no library entry behind them.
    if (inspectorScrollY.current !== null) return window.history.back();
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setInspected(null);
  }, []);

  useEffect(() => {
    function syncInspector() {
      const target = linkedAvatar();
      if (target) return showInspector(target);
      // Going back to a pack hash can scroll to its heading instead of the opener.
      if (window.location.hash && inspectorScrollY.current !== null) {
        window.scrollTo({ top: inspectorScrollY.current, behavior: "instant" });
      }
      inspectorScrollY.current = null;
      setInspected(null);
    }
    syncInspector();
    window.addEventListener("hashchange", syncInspector);
    return () => window.removeEventListener("hashchange", syncInspector);
  }, [showInspector]);

  // A keyed dialog can unmount while its replacement is opening.
  useEffect(() => {
    if (inspected) return;
    inspectorOpener.current?.focus({ preventScroll: true });
    inspectorOpener.current = null;
  }, [inspected]);


  return (
    <>
      <header className="wf-docs-intro">
        <svg className="wf-lib-botanical-accent" viewBox="0 0 230 190" fill="none" aria-hidden="true">
          {/* Trailing morning-glory vine */}
          <path d="M232 -4 C206 14 184 30 160 50 C134 72 112 92 86 116 C72 128 60 140 48 154" stroke="var(--lib-stem)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M168 44 C150 40 136 30 128 16" stroke="var(--lib-stem)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M112 94 C100 90 86 92 74 100" stroke="var(--lib-stem)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M196 24 C204 40 206 56 200 72" stroke="var(--lib-stem)" strokeWidth="1.4" strokeLinecap="round" />
          {/* Curling tendril */}
          <path d="M150 58 C138 66 136 78 144 82 C150 85 154 78 149 75" stroke="var(--lib-stem)" strokeWidth="1.2" strokeLinecap="round" />

          {/* Heart-shaped sage leaves */}
          <g stroke="var(--lib-ink)" strokeWidth="1" strokeLinejoin="round">
            <path fill="var(--lib-leaf)" d="M186 32 C176 18 160 14 152 24 C146 32 152 44 164 48 C172 50 182 44 186 32 Z" />
            <path fill="var(--lib-leaf-lit)" d="M140 66 C124 58 108 64 106 76 C104 88 118 96 130 92 C140 88 146 76 140 66 Z" />
            <path fill="var(--lib-leaf)" d="M206 60 C214 72 212 88 202 94 C192 100 182 92 182 82 C182 72 192 62 206 60 Z" />
            <path fill="var(--lib-leaf-lit)" d="M92 112 C78 104 62 108 58 120 C54 132 66 142 78 138 C88 134 96 122 92 112 Z" />
            <path fill="var(--lib-leaf)" d="M70 146 C60 140 48 144 46 154 C44 164 54 172 64 168 C72 164 76 154 70 146 Z" />
          </g>
          <g stroke="var(--lib-ink)" strokeWidth="0.7" strokeLinecap="round" opacity="0.65">
            <path d="M184 33 C174 36 166 40 158 45" />
            <path d="M138 68 C128 74 120 80 112 88" />
            <path d="M90 114 C80 120 72 126 64 134" />
          </g>

          {/* Layered morning-glory blooms: trumpet face with five fused petal rays */}
          <g stroke="var(--lib-ink)" strokeWidth="1" strokeLinejoin="round">
            <g transform="translate(124 18) rotate(-20)">
              <path fill="var(--lib-petal)" d="M0 -6 C-4 -20 -18 -26 -26 -18 C-32 -12 -28 -2 -20 4 C-28 8 -30 20 -22 25 C-14 30 -4 22 0 12 C4 22 14 30 22 25 C30 20 28 8 20 4 C28 -2 32 -12 26 -18 C18 -26 4 -20 0 -6 Z" />
              <path fill="var(--lib-petal-soft)" d="M0 -3 C-2 -12 -10 -16 -15 -11 C-19 -7 -16 -1 -11 2 M0 -3 C2 -12 10 -16 15 -11 C19 -7 16 -1 11 2" opacity="0.9" />
              <path fill="var(--lib-throat)" d="M-7 0 A7 7 0 1 0 7 0 A7 7 0 1 0 -7 0 Z" />
              <circle r="2.6" fill="var(--lib-throat-deep)" stroke="none" />
              <path d="M0 -6 L0 -24 M0 6 L-12 20 M0 6 L12 20" stroke="var(--lib-petal-soft)" strokeWidth="1.1" opacity="0.9" />
            </g>
            <g transform="translate(62 108) rotate(24) scale(1.18)">
              <path fill="var(--lib-petal-deep)" d="M0 -6 C-4 -20 -18 -26 -26 -18 C-32 -12 -28 -2 -20 4 C-28 8 -30 20 -22 25 C-14 30 -4 22 0 12 C4 22 14 30 22 25 C30 20 28 8 20 4 C28 -2 32 -12 26 -18 C18 -26 4 -20 0 -6 Z" />
              <path fill="var(--lib-petal)" d="M0 -22 C-8 -24 -18 -22 -22 -16 C-26 -10 -22 -2 -16 2 C-8 -2 -2 -10 0 -22 Z" />
              <path fill="var(--lib-petal-soft)" d="M0 -22 C8 -24 18 -22 22 -16 C26 -10 22 -2 16 2 C8 -2 2 -10 0 -22 Z" />
              <path fill="var(--lib-throat)" d="M-7.5 0 A7.5 7.5 0 1 0 7.5 0 A7.5 7.5 0 1 0 -7.5 0 Z" />
              <circle r="2.8" fill="var(--lib-throat-deep)" stroke="none" />
              <path d="M0 -7 L0 -24 M-6 4 L-18 18 M6 4 L18 18 M-7 -2 L-24 -6 M7 -2 L24 -6" stroke="var(--lib-petal-soft)" strokeWidth="1" opacity="0.85" />
            </g>
            <g transform="translate(176 112) rotate(8) scale(0.72)">
              <path fill="var(--lib-petal)" d="M0 -6 C-4 -20 -18 -26 -26 -18 C-32 -12 -28 -2 -20 4 C-28 8 -30 20 -22 25 C-14 30 -4 22 0 12 C4 22 14 30 22 25 C30 20 28 8 20 4 C28 -2 32 -12 26 -18 C18 -26 4 -20 0 -6 Z" />
              <path fill="var(--lib-throat)" d="M-7 0 A7 7 0 1 0 7 0 A7 7 0 1 0 -7 0 Z" />
              <circle r="2.6" fill="var(--lib-throat-deep)" stroke="none" />
            </g>
          </g>
          {/* Closed bud */}
          <path d="M44 156 C38 162 38 174 46 180 C54 174 54 162 48 156 Z" fill="var(--lib-petal-soft)" stroke="var(--lib-ink)" strokeWidth="1" strokeLinejoin="round" />
          <path d="M46 158 L46 178" stroke="var(--lib-petal)" strokeWidth="1" />
        </svg>
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Library</h1>
          <div className="wf-docs-subtitle-row">
            <span>{totalCount} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{PACKS.length} packs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>animated &amp; still</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <IntentLink href="/sponsor" className="wf-docs-link">Sponsor a pack</IntentLink>
          </div>
        </div>
        <p className="wf-docs-summary">
          Explore every pack and compare shapes. Download{" "}
          <a href={buildZipHref("all", selectedShape, selectedPalette)} download className="wf-docs-link">all {totalCount} SVGs (.zip)</a>{" "}
          or jump to the <IntentLink href="/docs" className="wf-docs-link">docs</IntentLink>.
        </p>
        <AskChatGPT
          question="Which pack fits my app?"
          prompt="Ask about my app and visual style first. After I reply, recommend one pack, explain why it fits and link to its preview."
        />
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
        <DocsToc items={LIBRARY_PACKS} onActiveChange={setSectionId} />
        {LIBRARY_PACKS.map((pack) => {
          const prefix = `${pack.id}/`;
          return (
            <LibraryPackSection
              key={pack.id}
              pack={pack}
              items={itemsByPack[pack.id]}
              sponsor={packSponsors[pack.id]}
              shape={packShapes[pack.id]}
              palette={palette}
              copiedId={copiedId?.startsWith(prefix) ? copiedId : null}
              onInspect={openInspector}
              onCopy={handleCopySnippet}
              sectionRef={sectionRefs[pack.id]}
            />
          );
        })}
      </div>

      <HarvestGarden shape={shape} palette={palette} onInspect={openInspector} />

      <LibraryShapeDock activePackId={sectionId} packSponsors={packSponsors} paused={!!inspected} onRandom={rollAvatar} />

      {inspectorSession > 0 && (
        <AvatarInspector
          session={inspectorSession}
          items={inspected ? itemsByPack[inspected.pack] : []}
          target={inspected}
          shape={selectedShape}
          palette={selectedPalette}
          onClose={closeInspector}
        />
      )}
      <span className="wf-docs-sr" aria-live="polite">{copiedId ? "Avatar JSX copied to clipboard" : ""}</span>
    </>
  );
}
