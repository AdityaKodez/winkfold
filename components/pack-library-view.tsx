"use client";

import { useContext, useEffect, useState, type ComponentType, type MouseEvent } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { DownloadIcon } from "@/components/icons";
import { buildAvatarHref, buildZipHref } from "@/lib/avatar-api";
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
  const ssrKey = `${props.packId}:${props.sponsor?.name ?? ""}:${props.sponsor?.href ?? ""}:${props.sponsor?.logo ?? ""}:${props.sponsor?.tagline ?? ""}`;
  const [loaded, setLoaded] = useState<{ packId: AvatarPack; Grid: ComponentType<PackGridProps> } | null>(null);
  const ClientGrid = loaded?.packId === props.packId ? loaded.Grid : null;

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
      const el = document.getElementById("wf-pack-grid-root");
      if (el && el.getAttribute("data-ssr-key") === ssrKey) {
        return { key: ssrKey, html: el.innerHTML };
      }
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
    if (!needsClientGrid || ClientGrid) return;
    let cancelled = false;
    void PACK_GRID_LOADERS[props.packId]()
      .then((mod) => {
        if (!cancelled) setLoaded({ packId: props.packId, Grid: mod.default });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [needsClientGrid, ClientGrid, props.packId, selectedShape, palette]);

  function syncPendingDownloadHref(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a.wf-lib-mini-link[href]");
    if (!link) return;
    const params = new URL(link.href, window.location.origin).searchParams;
    const avatar = params.get("avatar");
    if (!avatar) return;
    const name = link.closest("li")?.querySelector(".wf-lib-card-name")?.textContent ?? undefined;
    link.href = buildAvatarHref({
      avatar,
      shape: selectedShape,
      palette: selectedPalette,
      download: true,
      name,
    });
  }

  if (ClientGrid) {
    return <ClientGrid {...props} />;
  }
  if (activeSsrHtml !== null) {
    return (
      <InteractiveAvatarZone>
        <div
          id="wf-pack-grid-root"
          data-pack={props.packId}
          data-ssr-key={ssrKey}
          onClickCapture={syncPendingDownloadHref}
          dangerouslySetInnerHTML={{ __html: activeSsrHtml }}
        />
      </InteractiveAvatarZone>
    );
  }
  return null;
}
