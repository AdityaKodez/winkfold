import GardenIllustration from "@/components/garden-illustration";

const cottageGardenPlants = [
  { id: "nasturtiums", x: 65, y: 102, rootX: 88 },
  { id: "garden-sage", x: 131, y: 50, rootX: 148 },
  { id: "chamomile", x: 211, y: 97, rootX: 196 },
  { id: "pink-cosmos", x: 406, y: 43, rootX: 424 },
  { id: "rose-cosmos", x: 472, y: 62, rootX: 454 },
  { id: "trailing-nasturtiums", x: 540, y: 103, rootX: 521 },
];

export default function SponsorGardenFooter() {
  return (
    <footer aria-label="Cottage garden">
      <GardenIllustration
        source="/sponsor-cottage-garden.svg"
        viewBox="0 0 600 156"
        plants={cottageGardenPlants}
        foreground="watering-can"
      />
    </footer>
  );
}
