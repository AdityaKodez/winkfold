"use client";

import {
  useContext, useEffect, useRef, useState, type ComponentType, type MouseEvent,
} from "react";
import type { AvatarPack, AvatarShape } from "@winkfold/avatars/core";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { DownloadIcon } from "@/components/icons";
import { buildZipHref } from "@/lib/avatar-api";
import {
  packGridSsrKey,
  readReusablePackGridSsr,
  syncPackGridDownloadHrefs,
  syncPackGridDownloadLink,
} from "@/lib/pack-grid-client";
import { InitialLibrarySession, useLibraryDisplaySession } from "@/lib/library-session";
import { paletteColors } from "@/lib/library-palettes";
import { renderGridAvatar } from "@/components/grid-avatar";
import { loadFruitGrid, prefetchFruitGrids } from "@/lib/fruit-grid";
import { renderPackGridHtml } from "@/lib/pack-grid-ssr";
import type { PackGridProps } from "./pack-grids/create-pack-grid";

export function PackZipButton({
  packId,
  label,
  count,
}: {
  packId: AvatarPack;
  label: string;
  count: number;
}) {
  const { selectedShape, selectedPalette } = useLibraryDisplaySession();
  return (
    <a
      href={buildZipHref(packId, selectedShape, selectedPalette)}
      download
      className="wf-lib-zip-btn"
      title={`Download all ${count} ${label} SVGs as ZIP`}
    >
      <DownloadIcon />
      <span>Download ZIP</span>
    </a>
  );
}

// Compiling the SVG strings ahead of time leaves only DOM insertion and painting on the interaction path.
function warmFruitRenderCache(firstIndex: number, palette: Parameters<typeof paletteColors>[0]): () => void {
  if (typeof window === "undefined") return () => {};
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || connection?.effectiveType === "2g" || connection?.effectiveType === "slow-2g") return () => {};
  const timers: number[] = [];
  (["auto", "circle", "squircle", "square"] as const).forEach((shape, shapeIndex) => {
    timers.push(window.setTimeout(() => {
      void loadFruitGrid(shape).then(pool => {
        const colors = paletteColors(palette);
        pool.forEach((item, index) => {
          renderGridAvatar(pool, {
            avatar: item.id,
            name: item.name,
            shape,
            palette,
            colors,
            size: 56,
            interactive: true,
            title: item.name,
            idPrefix: `wf-p${firstIndex + index}`,
          });
        });
      }).catch(() => {});
    }, 1700 + shapeIndex * 650));
  });
  return () => timers.forEach(timer => window.clearTimeout(timer));
}

// Each page shows one pack; load its artwork chunk only if the user changes shape or palette.
const PACK_GRID_LOADERS: Record<AvatarPack, (shape: AvatarShape) => Promise<{ default: ComponentType<PackGridProps> }>> = {
  doodles: () => import("./pack-grids/doodles"),
  blocks: () => import("./pack-grids/blocks"),
  profiles: () => import("./pack-grids/profiles"),
  bloom: () => import("./pack-grids/bloom"),
  stamps: () => import("./pack-grids/stamps"),
  pixels: () => import("./pack-grids/pixels"),
  blots: () => import("./pack-grids/blots"),
  bauhaus: () => import("./pack-grids/bauhaus"),
  planets: () => import("./pack-grids/planets"),
  petals: () => import("./pack-grids/petals"),
  fruits: async shape => (await import("./pack-grids/fruits")).loadFruitPackGrid(shape),
};

const PACK_STYLE_LOADERS: Record<AvatarPack, () => Promise<unknown>> = {
  doodles: () => import("@winkfold/avatars/styles/doodles.css"),
  blocks: () => import("@winkfold/avatars/styles/blocks.css"),
  profiles: () => import("@winkfold/avatars/styles/profiles.css"),
  bloom: () => import("@winkfold/avatars/styles/bloom.css"),
  stamps: () => import("@winkfold/avatars/styles/stamps.css"),
  pixels: () => import("@winkfold/avatars/styles/pixels.css"),
  blots: () => import("@winkfold/avatars/styles/blots.css"),
  bauhaus: () => import("@winkfold/avatars/styles/bauhaus.css"),
  planets: () => import("@winkfold/avatars/styles/planets.css"),
  petals: () => import("@winkfold/avatars/styles/petals.css"),
  fruits: () => import("@winkfold/avatars/styles/fruits.css"),
};

export function PackCharacterGrid(props: PackGridProps) {
  const initial = useContext(InitialLibrarySession);
  const { selectedShape, selectedPalette, palette } = useLibraryDisplaySession();
  const matchesInitial = selectedShape === initial.shape && palette === initial.palette;
  const ssrKey = packGridSsrKey(props.packId, props.sponsor);
  const rootRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ key: string; Grid: ComponentType<PackGridProps> } | null>(null);
  const [loadErrorKey, setLoadErrorKey] = useState<string | null>(null);
  const [styleErrorPack, setStyleErrorPack] = useState<AvatarPack | null>(null);
  const loadAttemptKey = `${props.packId}:${selectedShape}:${palette}`;
  const gridKey = props.packId === "fruits" ? `fruits/${selectedShape}` : props.packId;
  if (loadErrorKey && loadErrorKey !== loadAttemptKey) setLoadErrorKey(null);
  const showLoadError = loadErrorKey === loadAttemptKey || styleErrorPack === props.packId;

  const [ssrState] = useState<{ key: string; html: string } | null>(() => {
    if (renderPackGridHtml) {
      return {
        key: ssrKey,
        html: renderPackGridHtml({
          packId: props.packId,
          packLabel: props.packLabel,
          firstIndex: props.firstIndex,
          shape: initial.shape,
          palette: initial.palette,
          sponsor: props.sponsor,
        }),
      };
    }
    if (typeof document !== "undefined") {
      return readReusablePackGridSsr(document.getElementById("wf-pack-grid-root"), ssrKey);
    }
    return null;
  });

  const activeSsrHtml = ssrState?.key === ssrKey ? ssrState.html : null;
  const needsClientGrid = !matchesInitial || activeSsrHtml === null;
  const ClientGrid = loaded?.key === gridKey && (props.packId !== "fruits" || needsClientGrid) ? loaded.Grid : null;

  useEffect(() => {
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      void PACK_STYLE_LOADERS[props.packId]().catch(() => {
        if (!cancelled) setStyleErrorPack(props.packId);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [props.packId]);

  useEffect(() => {
    if (props.packId !== "fruits") return;
    const stopPrefetch = prefetchFruitGrids();
    const stopWarm = warmFruitRenderCache(props.firstIndex, palette);
    return () => {
      stopPrefetch();
      stopWarm();
    };
  }, [props.packId, props.firstIndex, palette]);

  useEffect(() => {
    if (ClientGrid || activeSsrHtml === null) return;
    const root = rootRef.current;
    if (!root) return;
    syncPackGridDownloadHrefs(root, selectedShape, selectedPalette);
  }, [ClientGrid, activeSsrHtml, selectedShape, selectedPalette]);

  useEffect(() => {
    if (!needsClientGrid || ClientGrid) return;
    let cancelled = false;
    void PACK_GRID_LOADERS[props.packId](selectedShape)
      .then((mod) => {
        if (!cancelled) setLoaded({ key: gridKey, Grid: mod.default });
      })
      .catch(() => {
        if (!cancelled) setLoadErrorKey(loadAttemptKey);
      });
    return () => {
      cancelled = true;
    };
  }, [needsClientGrid, ClientGrid, props.packId, selectedShape, palette, loadAttemptKey, gridKey]);

  function syncPendingDownloadHref(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a.wf-lib-mini-link[href]");
    if (!link) return;
    syncPackGridDownloadLink(link, selectedShape, selectedPalette);
  }

  const loadErrorUi = showLoadError ? (
    <div className="wf-lib-grid-error" role="alert">
      <p className="wf-docs-lead">Couldn’t finish loading this pack.</p>
      <button
        type="button"
        className="wf-docs-link"
        onClick={() => window.location.reload()}
      >
        Retry
      </button>
    </div>
  ) : null;

  // Hold the previous drawing until the next shape arrives. Downloads always
  // follow the selected shape, even during that request.
  const VisibleGrid = ClientGrid ?? (props.packId === "fruits" && needsClientGrid && loaded?.key.startsWith("fruits/") ? loaded.Grid : null);
  if (VisibleGrid) {
    return (
      <>
        {loadErrorUi}
        <VisibleGrid {...props} />
      </>
    );
  }
  if (activeSsrHtml !== null) {
    return (
      <>
        {loadErrorUi}
        <InteractiveAvatarZone>
          <div
            ref={rootRef}
            id="wf-pack-grid-root"
            data-pack={props.packId}
            data-ssr-key={ssrKey}
            onClickCapture={syncPendingDownloadHref}
            dangerouslySetInnerHTML={{ __html: activeSsrHtml }}
          />
        </InteractiveAvatarZone>
      </>
    );
  }
  if (loadErrorUi) return loadErrorUi;
  return null;
}
