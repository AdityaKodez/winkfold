"use client";

import type { AvatarPack, CompiledAvatar } from "@winkfold/avatars/art";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { createGridAvatar } from "@/components/grid-avatar";
import PackSponsorCard from "@/components/pack-sponsor-card";
import { buildAvatarHref } from "@/lib/avatar-api";
import { useLibraryDisplaySession } from "@/lib/library-session";
import { paletteColors } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";

export interface PackGridProps {
  packId: AvatarPack;
  packLabel: string;
  /** Position of the pack's first avatar in the full library, used for SVG IDs. */
  firstIndex: number;
  sponsor?: Sponsor;
}

export function createPackGrid(items: readonly CompiledAvatar[]) {
  const GridAvatar = createGridAvatar(items);

  return function PackGrid({ packLabel, firstIndex, sponsor }: PackGridProps) {
    const { selectedShape, palette } = useLibraryDisplaySession();
    const colors = paletteColors(palette);
    return (
      <InteractiveAvatarZone>
        <ul className="wf-lib-grid" aria-label={`${packLabel} avatars`}>
          {sponsor && <PackSponsorCard packLabel={packLabel} sponsor={sponsor} items={items} palette={palette} Avatar={GridAvatar} />}
          {items.map((item, index) => {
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
                    idPrefix={`wf-p${firstIndex + index}`}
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
  };
}
