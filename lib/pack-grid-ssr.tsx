import { renderToStaticMarkup } from "react-dom/server";
import { ALL_AVATAR_ART, type AvatarPack, type AvatarShape } from "@winkfold/avatars/art";
import auto from "@/public/art/field-fruits-grid-auto.json";
import circle from "@/public/art/field-fruits-grid-circle.json";
import square from "@/public/art/field-fruits-grid-square.json";
import squircle from "@/public/art/field-fruits-grid-squircle.json";
import { createGridAvatar } from "@/components/grid-avatar";
import { PackGridList } from "@/components/pack-grid-list";
import type { PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";

type PackEntry = {
  items: typeof ALL_AVATAR_ART;
  Avatar: ReturnType<typeof createGridAvatar>;
};

const packCache = new Map<string, PackEntry>();
const fruitPreviews = { auto, circle, square, squircle };

export function getLibraryGridSsrArtwork(pack: AvatarPack, shape: AvatarShape): typeof ALL_AVATAR_ART {
  return pack === "fruits" ? fruitPreviews[shape] as typeof ALL_AVATAR_ART : ALL_AVATAR_ART;
}

function getPackEntry(packId: AvatarPack, shape: AvatarShape): PackEntry {
  const key = packId === "fruits" ? `fruits/${shape}` : packId;
  let entry = packCache.get(key);
  if (!entry) {
    const items = packId === "fruits" ? fruitPreviews[shape] as typeof ALL_AVATAR_ART : ALL_AVATAR_ART.filter((item) => item.pack === packId);
    entry = { items, Avatar: createGridAvatar(items) };
    packCache.set(key, entry);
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
  const { items, Avatar } = getPackEntry(props.packId, props.shape);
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
