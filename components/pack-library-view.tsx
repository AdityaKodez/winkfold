"use client";

import type { AvatarPack } from "@winkfold/avatars/core";
import IntentLink from "@/components/intent-link";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { GridAvatar, itemsByPack } from "@/components/library-grid-avatar";
import PackSponsorCard from "@/components/pack-sponsor-card";
import { DownloadIcon } from "@/components/icons";
import { buildAvatarHref, buildZipHref } from "@/lib/avatar-api";
import { useLibraryDisplaySession } from "@/lib/library-session";
import { paletteColors } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";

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

export function PackCharacterGrid({
  packId,
  packLabel,
  sponsor,
}: {
  packId: AvatarPack;
  packLabel: string;
  sponsor?: Sponsor;
}) {
  const { selectedShape, palette } = useLibraryDisplaySession();
  const colors = paletteColors(palette);
  return (
    <InteractiveAvatarZone>
      <ul className="wf-lib-grid" aria-label={`${packLabel} avatars`}>
        {sponsor && <PackSponsorCard pack={packId} packLabel={packLabel} sponsor={sponsor} />}
        {itemsByPack[packId].map((item) => {
          const svgHref = buildAvatarHref({
            avatar: item.id,
            shape: selectedShape,
            palette,
            download: true,
            name: item.name,
          });
          return (
            <li key={item.id} className="wf-lib-card">
              <div className="wf-lib-card-stage" title={item.name}>
                <GridAvatar
                  name={item.name}
                  avatar={item.id}
                  shape={selectedShape}
                  palette={palette}
                  colors={colors}
                  size={56}
                  interactive
                  title={item.name}
                  idPrefix={`wf-p${item.index}`}
                  accessibleLabel={item.name}
                />
              </div>
              <span className="wf-docs-caption wf-lib-card-name">{item.name}</span>
              <div className="wf-lib-card-actions">
                <a href={svgHref} download className="wf-lib-mini-link" aria-label={`Download ${item.name} SVG`}>
                  svg
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </InteractiveAvatarZone>
  );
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
