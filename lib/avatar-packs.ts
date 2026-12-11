import type { AvatarPack } from "@winkfold/avatars/core";

interface PackMeta {
  readonly id: AvatarPack;
  readonly label: string;
  readonly unit: string;
  readonly sampleId: string;
}

export const PACKS: readonly PackMeta[] = [
  { id: "doodles", label: "Doodles", unit: "faces", sampleId: "doodles/winking" },
  { id: "blocks", label: "Blocks", unit: "blocks", sampleId: "blocks/bright-eyed" },
  { id: "profiles", label: "Profiles", unit: "portraits", sampleId: "profiles/blue-boater" },
  { id: "bloom", label: "Bloom", unit: "gradient faces", sampleId: "bloom/chuckle" },
  { id: "stamps", label: "Stamps", unit: "stamps", sampleId: "stamps/wink" },
  { id: "pixels", label: "Pixels", unit: "pixel sprites", sampleId: "pixels/beret" },
];
