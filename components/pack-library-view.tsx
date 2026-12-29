"use client";

import { useContext, useEffect, useState, type ComponentType } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import IntentLink from "@/components/intent-link";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { DownloadIcon } from "@/components/icons";
import { buildZipHref } from "@/lib/avatar-api";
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
  const { selectedShape, palette } = useLibraryDisplaySession();
  const matchesInitial = selectedShape === initial.shape && palette === initial.palette;
  const [loaded, setLoaded] = useState<{ packId: AvatarPack; Grid: ComponentType<PackGridProps> } | null>(null);
  const ClientGrid = loaded?.packId === props.packId ? loaded.Grid : null;

  const [ssrState] = useState<{ packId: AvatarPack; html: string } | null>(() => {
    if (renderPackGridHtml) {
      return {
        packId: props.packId,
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
      if (el && el.getAttribute("data-pack") === props.packId) {
        return { packId: props.packId, html: el.innerHTML };
      }
    }
    return null;
  });

  const activeSsrHtml = ssrState?.packId === props.packId ? ssrState.html : null;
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
    void PACK_GRID_LOADERS[props.packId]().then((mod) => {
      if (!cancelled) setLoaded({ packId: props.packId, Grid: mod.default });
    });
    return () => {
      cancelled = true;
    };
  }, [needsClientGrid, ClientGrid, props.packId]);

  if (ClientGrid) {
    return <ClientGrid {...props} />;
  }
  if (activeSsrHtml !== null) {
    return (
      <InteractiveAvatarZone>
        <div
          id="wf-pack-grid-root"
          data-pack={props.packId}
          dangerouslySetInnerHTML={{ __html: activeSsrHtml }}
        />
      </InteractiveAvatarZone>
    );
  }
  return null;
}

export function PackShelf({ packId }: { packId: AvatarPack }) {
  return (
    <nav className="wf-lib-pack-nav" aria-label="Avatar packs">
      <ul className="wf-lib-pack-shelf">
        {LIBRARY_PACKS.map((candidate) => {
          const active = candidate.id === packId;
          return (
            <li key={candidate.id} className="wf-lib-pack-shelf-item">
              <IntentLink
                href={`/library/${candidate.id}`}
                className="wf-lib-pack-shelf-link"
                aria-current={active ? "page" : undefined}
              >
                <span className="wf-lib-pack-shelf-label-wrap">
                  <span className="wf-lib-pack-shelf-label">{candidate.label}</span>
                  {active && (
                    <span className="wf-lib-pack-shelf-underline" aria-hidden="true">
                      <svg viewBox="0 0 48 7" preserveAspectRatio="none">
                        <path fill="currentColor" d="M1 1.5C14 4.3 32 3.8 46.4.6c1.4-.3 1.9 1.2.6 1.9C35 8 12 8.5.6 3.2c-1.1-.5-.8-2 .4-1.7Z" />
                      </svg>
                    </span>
                  )}
                </span>
              </IntentLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
