"use client";

import type { AvatarPack } from "@winkfold/avatars/core";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { GridAvatar } from "@/components/library-grid-avatar";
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
  items,
  sponsor,
}: {
  packId: AvatarPack;
  packLabel: string;
  items: readonly { id: string; name: string }[];
  sponsor?: Sponsor;
}) {
  const { selectedShape, palette } = useLibraryDisplaySession();
  const colors = paletteColors(palette);
  return (
    <InteractiveAvatarZone>
      <ul className="wf-lib-grid" aria-label={`${packLabel} avatars`}>
        {sponsor && <PackSponsorCard pack={packId} packLabel={packLabel} sponsor={sponsor} />}
        {items.map((item) => {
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
                  idPrefix={`wf-p-${item.id.replaceAll("/", "-")}`}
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
