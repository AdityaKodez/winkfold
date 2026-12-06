import GardenIllustration from "@/components/garden-illustration";

// Bloom centers and stem roots are in the illustration's viewBox coordinates.
const sprigs = [
  { id: "blush-spray", x: 33, y: 17, rootX: 13 },
  { id: "blue-star", x: 101, y: 54, rootX: 53 },
  { id: "golden-spray", x: 45, y: 104, rootX: 53 },
  { id: "coral-poppy", x: 145, y: 97, rootX: 139 },
  { id: "periwinkle-daisy", x: 211, y: 77, rootX: 214 },
  { id: "tall-buttercup", x: 337, y: 53, rootX: 346 },
  { id: "little-buttercup", x: 268, y: 104, rootX: 306 },
  { id: "field-buttercup", x: 368, y: 104, rootX: 346 },
  { id: "cornflower", x: 461, y: 70, rootX: 445 },
  { id: "lavender-buds", x: 407, y: 116, rootX: 441 },
  { id: "orange-cup", x: 554, y: 102, rootX: 545 },
] as const;

export default function DocsWildflowers() {
  return (
    <GardenIllustration
      source="/react-wildflowers.svg"
      viewBox="0 -10 600 161"
      plants={sprigs}
    />
  );
}
