"use client";

import {
  useContext, useEffect, useRef, useState, type ComponentType, type MouseEvent,
} from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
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

// Each page shows one pack; load its artwork chunk only if the user changes shape or palette.
const PACK_GRID_LOADERS: Record<AvatarPack, () => Promise<{ default: ComponentType<PackGridProps> }>> = {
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
};

export function PackCharacterGrid(props: PackGridProps) {
  const initial = useContext(InitialLibrarySession);
  const { selectedShape, selectedPalette, palette } = useLibraryDisplaySession();
  const matchesInitial = selectedShape === initial.shape && palette === initial.palette;
  const ssrKey = packGridSsrKey(props.packId, props.sponsor);
  const rootRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ packId: AvatarPack; Grid: ComponentType<PackGridProps> } | null>(null);
  const [loadError, setLoadError] = useState<{
    packId: AvatarPack;
    shape: typeof selectedShape;
    palette: typeof palette;
    token: number;
  } | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const ClientGrid = loaded && loaded.packId === props.packId ? loaded.Grid : null;
  const showLoadError = Boolean(
    loadError
    && loadError.packId === props.packId
    && loadError.shape === selectedShape
    && loadError.palette === palette
    && loadError.token === retryToken,
  );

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

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      void PACK_STYLE_LOADERS[props.packId]();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [props.packId]);

  useEffect(() => {
    if (ClientGrid || activeSsrHtml === null) return;
    const root = rootRef.current;
    if (!root) return;
    syncPackGridDownloadHrefs(root, selectedShape, selectedPalette);
  }, [ClientGrid, activeSsrHtml, selectedShape, selectedPalette]);

  useEffect(() => {
    if (!needsClientGrid || ClientGrid) return;
    let cancelled = false;
    void PACK_GRID_LOADERS[props.packId]()
      .then((mod) => {
        if (!cancelled) setLoaded({ packId: props.packId, Grid: mod.default });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError({
            packId: props.packId,
            shape: selectedShape,
            palette,
            token: retryToken,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [needsClientGrid, ClientGrid, props.packId, selectedShape, palette, retryToken]);

  function syncPendingDownloadHref(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a.wf-lib-mini-link[href]");
    if (!link) return;
    syncPackGridDownloadLink(link, selectedShape, selectedPalette);
  }

  if (ClientGrid) {
    return <ClientGrid {...props} />;
  }
  if (activeSsrHtml !== null) {
    return (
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
    );
  }
  if (showLoadError) {
    return (
      <div className="wf-lib-grid-error" role="alert">
        <p className="wf-docs-lead">Couldn’t load this pack’s artwork.</p>
        <button
          type="button"
          className="wf-docs-link"
          onClick={() => setRetryToken((token) => token + 1)}
        >
          Retry
        </button>
      </div>
    );
  }
  return null;
}
