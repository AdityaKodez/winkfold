"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import AskChatGPT from "@/components/ask-chatgpt";
import IntentLink from "@/components/intent-link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AvatarPack, AvatarShape } from "@winkfold/avatars/art";
import InteractiveAvatarZone from "./interactive-avatar-zone";
import { buildAvatarHref, buildZipHref, toJsxAttr } from "@/lib/avatar-api";
import { PACKS, LIBRARY_PACKS, avatarAnchorId, randomAvatarIndex } from "@/lib/avatar-packs";
import { packPlacements } from "@/lib/sponsor-placements";
import { copyText } from "@/lib/clipboard";
import { useLibraryDisplaySession } from "@/lib/library-session";
import { paletteColors, paletteJsx, type PaletteSelection } from "@/lib/library-palettes";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";
import type { FruitRenderer, InspectorTarget, OpenInspector } from "./avatar-inspector";
import { DocsToc } from "./docs-toc";
import { animateDownload, DownloadIcon } from "./icons";
import PackSponsorCard from "./pack-sponsor-card";
import { SponsorSlot } from "./sponsor-pill";
import {
  GridAvatar, LibraryGridArtwork, useLibraryGridArtwork, type LibraryGridDisplay,
} from "./library-grid-avatar";
import LibraryShapeDock from "./library-shape-dock";
import NewsletterSignup from "./newsletter-signup";
import SunflowerField from "./sunflower-field";

let inspectorPreload: Promise<unknown> | null = null;
function preloadInspector() {
  inspectorPreload ??= import("./avatar-inspector");
}
const AvatarInspector = dynamic(() => import("./avatar-inspector"), { ssr: false });

const sponsorPackIds = new Set(packPlacements.map(pack => pack.id));
type LibraryAvatarItem = InspectorTarget & { index: number };

function linkedAvatar(gridItems: readonly LibraryAvatarItem[]) {
  const { hash } = window.location;
  if (!hash.startsWith("#avatar-")) return;
  return gridItems.find(item => avatarAnchorId(item.id) === hash.slice(1));
}

function buildAvatarSnippet(avatarId: string, name: string, shape: AvatarShape, palette: PaletteSelection, tag = "Avatar"): string {
  const parts = [`avatar="${avatarId}"`];
  if (shape !== "auto") parts.push(`shape="${shape}"`);
  if (palette !== "default") parts.push(`name=${toJsxAttr(name)}${paletteJsx(paletteColors(palette))}`);
  parts.push("interactive");
  return `<${tag} ${parts.join(" ")} />`;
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
  const { name } = item;
  const isFruit = item.pack === "fruits";
  const svgHref = buildAvatarHref({ avatar: item.id, shape, palette, download: true, name });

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
        aria-label={`Open ${name} details`}
        title={`View ${name}`}
      >
        <GridAvatar
          name={name}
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
      <span className="wf-docs-caption wf-lib-card-name">{name}</span>
      <div className="wf-lib-card-actions">
        <button
          type="button"
          className="wf-lib-mini-link"
          data-copied={isCopied ? "true" : undefined}
          onClick={() => onCopy(item.id, buildAvatarSnippet(item.id, name, shape, palette, isFruit ? "FruitsAvatar" : undefined))}
          title={isCopied ? "Copied JSX" : `Copy JSX for ${name}`}
          aria-label={`Copy JSX for ${name}`}
        >
          {isCopied ? "copied" : "copy"}
        </button>
        <span aria-hidden="true" className="wf-docs-subtitle-sep">·</span>
        <a href={svgHref} download className="wf-lib-mini-link" title={`Download ${name} SVG`} aria-label={`Download ${name} SVG`}>
          svg
        </a>
      </div>
    </li>
  );
});

const LibraryPackSection = memo(function LibraryPackSection({
  pack, items, sponsor, shape, palette, initialDisplay, copiedId, onInspect, onCopy, sectionRef,
}: {
  pack: (typeof PACKS)[number];
  items: readonly LibraryAvatarItem[];
  sponsor?: Sponsor;
  shape: AvatarShape;
  palette: PaletteSelection;
  initialDisplay: LibraryGridDisplay;
  copiedId: string | null;
  onInspect: OpenInspector;
  onCopy: (id: string, snippet: string) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}) {
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  const { artwork, failed, root } = useLibraryGridArtwork(pack.id, items[0]?.index, initialDisplay, { shape, palette });
  useEffect(() => {
    if (pack.id === "fruits") void import("@winkfold/avatars/styles/fruits.css");
  }, [pack.id]);
  return (
    <section ref={sectionRef} data-pack-section={pack.id} className="wf-docs-section" aria-labelledby={pack.id}>
      <div className="wf-lib-pack-head">
        <div className="wf-lib-pack-title-row">
          <h2 id={pack.id} className="wf-docs-section-title"><IntentLink href={`/library/${pack.id}`} className="wf-lib-pack-title-link">{pack.label}</IntentLink></h2>
          <span className="wf-docs-prop-default">{items.length} {pack.unit}</span>
          {!activeSponsor && sponsorPackIds.has(pack.id) && (
            <>
              <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
              <SponsorSlot
                href={`/sponsor/checkout/${pack.id}`}
                label=""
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
      {failed && (
        <div className="wf-lib-grid-error" role="alert">
          <p className="wf-docs-lead">Couldn’t finish loading this pack.</p>
          <button type="button" className="wf-docs-link" onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}
      <InteractiveAvatarZone>
        <LibraryGridArtwork value={artwork}>
          <ul ref={root} className="wf-lib-grid" aria-label={`${pack.label} avatars`}>
            {activeSponsor && <PackSponsorCard
              packLabel={pack.label}
              sponsor={activeSponsor}
              items={items}
              palette={palette}
              Avatar={GridAvatar}
              previewShape={pack.id === "fruits" ? shape : "auto"}
            />}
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
        </LibraryGridArtwork>
      </InteractiveAvatarZone>
    </section>
  );
});

export default function LibraryShowcase({
  titleSponsor, packSponsors, gridItems, initialDisplay, signupFaces,
}: {
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  gridItems: readonly LibraryAvatarItem[];
  initialDisplay: LibraryGridDisplay;
  signupFaces: ReactNode;
}) {
  const router = useRouter();
  const totalCount = gridItems.length;
  const itemsByPack = useMemo(() => Object.fromEntries(PACKS.map(({ id }) => [
    id, gridItems.filter(item => item.pack === id),
  ])), [gridItems]);
  const { palette, selectedShape, selectedPalette } = useLibraryDisplaySession();
  const [sectionId, setSectionId] = useState("");
  const [packShapes, setPackShapes] = useState(() =>
    Object.fromEntries(PACKS.map(pack => [pack.id, selectedShape]))
  );
  const packNodesRef = useRef<Partial<Record<AvatarPack, HTMLElement>>>({});
  // Fruits is short enough that the next pack can share the first screen.
  const visiblePacksRef = useRef<Set<AvatarPack>>(new Set(LIBRARY_PACKS.slice(0, 2).map(pack => pack.id)));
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
  const [fruitRenderer, setFruitRenderer] = useState<FruitRenderer | null>(null);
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
    if (linkedAvatar(gridItems)) window.history.replaceState(window.history.state, "", hash);
    else window.history.pushState({ wfInspectorScrollY: window.scrollY }, "", hash);
    showInspector(target);
  }, [gridItems, showInspector]);

  useEffect(() => {
    if (inspected?.pack !== "fruits" || fruitRenderer?.shape === selectedShape) return;
    const controller = new AbortController();
    void import("./fruit-inspector").then(({ loadFruitRenderer }) => loadFruitRenderer(selectedShape, controller.signal)).then(renderer => {
      if (!controller.signal.aborted) setFruitRenderer(renderer);
    }).catch(() => {
      if (!controller.signal.aborted) router.replace("/library/fruits");
    });
    return () => controller.abort();
  }, [inspected, selectedShape, fruitRenderer, router]);

  const lastRoll = useRef(-1);
  function rollAvatar(button: HTMLButtonElement) {
    lastRoll.current = randomAvatarIndex(totalCount, lastRoll.current);
    openInspector(gridItems[lastRoll.current], button);
  }

  const closeInspector = useCallback(() => {
    // Only go back for entries we pushed. Shared links may have no library entry behind them.
    if (inspectorScrollY.current !== null) return window.history.back();
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setInspected(null);
  }, []);

  useEffect(() => {
    function syncInspector() {
      const target = linkedAvatar(gridItems);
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
  }, [gridItems, showInspector]);

  // A keyed dialog can unmount while its replacement is opening.
  useEffect(() => {
    if (inspected) return;
    inspectorOpener.current?.focus({ preventScroll: true });
    inspectorOpener.current = null;
  }, [inspected]);


  return (
    <>
      <header className="wf-docs-intro">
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
              initialDisplay={initialDisplay}
              copiedId={copiedId?.startsWith(prefix) ? copiedId : null}
              onInspect={openInspector}
              onCopy={handleCopySnippet}
              sectionRef={sectionRefs[pack.id]}
            />
          );
        })}
      </div>

      <NewsletterSignup source="Winkfold Library" faces={signupFaces} />
      <SunflowerField />

      <LibraryShapeDock activePackId={sectionId} packSponsors={packSponsors} paused={!!inspected} onRandom={rollAvatar} />

      {inspectorSession > 0 && (
        <AvatarInspector
          session={inspectorSession}
          items={inspected ? (itemsByPack[inspected.pack] ?? []) : []}
          target={inspected?.pack === "fruits" && fruitRenderer?.shape !== selectedShape ? null : inspected}
          shape={selectedShape}
          palette={selectedPalette}
          onClose={closeInspector}
          fruitRenderer={fruitRenderer}
        />
      )}
      <span className="wf-docs-sr" aria-live="polite">{copiedId ? "Avatar JSX copied to clipboard" : ""}</span>
    </>
  );
}
