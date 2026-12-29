import { renderToStaticMarkup } from "react-dom/server";
import { ALL_AVATAR_ART, type AvatarPack, type AvatarShape } from "@winkfold/avatars/art";
import { createGridAvatar } from "@/components/grid-avatar";
import { PackGridList } from "@/components/pack-grid-list";
import type { PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";

type PackEntry = {
  items: typeof ALL_AVATAR_ART;
  Avatar: ReturnType<typeof createGridAvatar>;
};

export const libraryGridSsrArtwork = ALL_AVATAR_ART;

const packCache = new Map<AvatarPack, PackEntry>();

function getPackEntry(packId: AvatarPack): PackEntry {
  let entry = packCache.get(packId);
  if (!entry) {
    const items = ALL_AVATAR_ART.filter((item) => item.pack === packId);
    entry = { items, Avatar: createGridAvatar(items) };
    packCache.set(packId, entry);
  }
  return entry;
}

export function renderPackGridHtml(props: {
  packId: AvatarPack;
  packLabel: string;
  firstIndex: number;
  shape: AvatarShape;
  palette: PaletteSelection;
  sponsor?: Sponsor;
}): string {
  const { items, Avatar } = getPackEntry(props.packId);
  return renderToStaticMarkup(
    <PackGridList
      items={items}
      Avatar={Avatar}
      packLabel={props.packLabel}
      firstIndex={props.firstIndex}
      shape={props.shape}
      palette={props.palette}
      sponsor={props.sponsor}
      staticLogo
    />,
  );
}
