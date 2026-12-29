"use client";

import type { AvatarPack, AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { createGridAvatar } from "@/components/grid-avatar";
import { PackGridList } from "@/components/pack-grid-list";
import { useLibraryDisplaySession } from "@/lib/library-session";
import type { Sponsor } from "@/lib/title-sponsor";

export interface PackGridProps {
  packId: AvatarPack;
  packLabel: string;
  /** Position of the pack's first avatar in the full library, used for SVG IDs. */
  firstIndex: number;
  sponsor?: Sponsor;
}

export function createPackGrid(items: readonly CompiledAvatar[], previewShape?: AvatarShape) {
  const GridAvatar = createGridAvatar(items);

  return function PackGrid({ packLabel, firstIndex, sponsor }: PackGridProps) {
    const { selectedShape, palette } = useLibraryDisplaySession();
    return (
      <InteractiveAvatarZone>
        <PackGridList
          items={items}
          Avatar={GridAvatar}
          packLabel={packLabel}
          firstIndex={firstIndex}
          shape={selectedShape}
          previewShape={previewShape}
          palette={palette}
          sponsor={sponsor}
        />
      </InteractiveAvatarZone>
    );
  };
}
