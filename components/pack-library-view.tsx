"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import IntentLink from "@/components/intent-link";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { DownloadIcon } from "@/components/icons";
import { buildZipHref } from "@/lib/avatar-api";
import { useLibraryDisplaySession } from "@/lib/library-session";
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

// Each page shows one pack, so load only that pack's artwork.
const PACK_GRIDS: Record<AvatarPack, ComponentType<PackGridProps>> = {
  doodles: dynamic(() => import("./pack-grids/doodles")),
  blocks: dynamic(() => import("./pack-grids/blocks")),
  profiles: dynamic(() => import("./pack-grids/profiles")),
  bloom: dynamic(() => import("./pack-grids/bloom")),
  stamps: dynamic(() => import("./pack-grids/stamps")),
  pixels: dynamic(() => import("./pack-grids/pixels")),
  blots: dynamic(() => import("./pack-grids/blots")),
  bauhaus: dynamic(() => import("./pack-grids/bauhaus")),
  planets: dynamic(() => import("./pack-grids/planets")),
  petals: dynamic(() => import("./pack-grids/petals")),
};

export function PackCharacterGrid(props: PackGridProps) {
  const Grid = PACK_GRIDS[props.packId];
  return <Grid {...props} />;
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
