import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { ALL_AVATAR_ART, type AvatarPack, type AvatarShape, type CompiledAvatar } from "@winkfold/avatars/art";
import auto from "@/public/art/field-fruits-grid-auto.json";
import circle from "@/public/art/field-fruits-grid-circle.json";
import square from "@/public/art/field-fruits-grid-square.json";
import squircle from "@/public/art/field-fruits-grid-squircle.json";
import { createGridAvatar } from "@/components/grid-avatar";
import { PackGridList } from "@/components/pack-grid-list";
import type { PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";
import { previewTextures } from "./pack-grid-ssr-preview-textures";

type PackEntry = {
  items: typeof ALL_AVATAR_ART;
  Avatar: ReturnType<typeof createGridAvatar>;
};

function replacePreviewTextures(markup: string): string {
  return markup.replace(/data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+/g, url => {
    const key = createHash("sha256").update(url).digest("hex");
    return previewTextures[key] ?? url;
  });
}

function toPreviewArtwork(item: CompiledAvatar): CompiledAvatar {
  if (item.pack === "planets") return { ...item, body: replacePreviewTextures(item.body) };
  if (item.pack !== "petals") return item;
  const { framedFill, framePetals, collars } = item;
  return {
    ...item,
    body: replacePreviewTextures(item.body),
    framedFill: framedFill && replacePreviewTextures(framedFill),
    framePetals: framePetals && {
      drawn: replacePreviewTextures(framePetals.drawn),
      painted: replacePreviewTextures(framePetals.painted),
    },
    collars: collars && Object.fromEntries(Object.entries(collars).map(([shape, markup]) =>
      [shape, replacePreviewTextures(markup)],
    )),
  };
}

const libraryGridSsrArtwork = ALL_AVATAR_ART.map(toPreviewArtwork);
const packCache = new Map<string, PackEntry>();
const fruitPreviews = { auto, circle, square, squircle };

export function getLibraryGridSsrArtwork(pack: AvatarPack, shape: AvatarShape): typeof ALL_AVATAR_ART {
  return pack === "fruits" ? fruitPreviews[shape] as typeof ALL_AVATAR_ART : libraryGridSsrArtwork;
}

function getPackEntry(packId: AvatarPack, shape: AvatarShape): PackEntry {
  const key = packId === "fruits" ? `fruits/${shape}` : packId;
  let entry = packCache.get(key);
  if (!entry) {
    const artwork = getLibraryGridSsrArtwork(packId, shape);
    const items = packId === "fruits" ? artwork : artwork.filter((item) => item.pack === packId);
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
