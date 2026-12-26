// The view behind each flower when a shape frames it. Neighbors are out of
// focus copies of the same bloom: [x, y, scale, rotation, opacity].
export const flowers = [
  { slug: "alstro", name: "Alstro", finish: { contrast: 1.05, vivid: 1.08, lift: 1.05 }, accent: "#F0492E", sky: ["#86AEE4", "#A3B4E6", "#C9AEDD"], stem: "#D9604E", neighbors: [[4, 90, .62, 40], [104, 78, .55, 200], [97, 4, .32, 90, .7]] },
  { slug: "magnolia", name: "Magnolia", finish: { contrast: 1.04, vivid: 1, lift: 1 }, accent: "#F3E3BE", sky: ["#3A0A0C", "#2A0406", "#1B0204"], glow: "#B8503A", glowing: 0.16 },
  { slug: "cosmos", name: "Cosmos", finish: { contrast: 1.08, vivid: 1.06, lift: 1.05 }, accent: "#E2207F", sky: ["#62A8E6", "#2E7DCA", "#19589F"] },
  { slug: "sonata", name: "Sonata", finish: { contrast: 1.03, vivid: 1.12, lift: 0.98 }, accent: "#F4EFE2", sky: ["#5EA4E4", "#2C7CCB", "#17559C"] },
  { slug: "lily", name: "Lily", accent: "#EE3A80", sky: ["#BFE3D2", "#7FC0AE", "#3F8E86"], neighbors: [[4, 90, .62, 50], [101, 12, .5, 160, .85]] },
  { slug: "hibiscus", name: "Hibiscus", accent: "#FF7A44", sky: ["#8FE0D8", "#45B5BE", "#1F7F9C"], neighbors: [[97, 92, .56, 70], [3, 8, .38, 200, .8]] },
  { slug: "anemone", name: "Anemone", accent: "#5B35DC", sky: ["#FFD9C2", "#F7B2B0", "#D489B4"], neighbors: [[4, 92, .54, 30], [99, 9, .4, 110, .8]] },
  { slug: "plumeria", name: "Plumeria", finish: { contrast: 1.03, vivid: 1.08, lift: 0.98, chroma: "4:4:4" }, quality: 80, throat: true, accent: "#FFC860", sky: ["#6ED3E0", "#33A5CC", "#1C6FAE"], neighbors: [[97, 92, .56, 40], [2, 9, .42, 100, .8]] },
  { slug: "lotus", name: "Lotus", accent: "#F2659B", sky: ["#4C6B8C", "#2C4468", "#141F3E"], glow: "#FFC9DC", neighbors: [[3, 92, .58, 20, .8], [100, 10, .44, 70, .65]] },
  { slug: "poppy", name: "Poppy", accent: "#4F9FF0", sky: ["#FFE7B8", "#FBC88C", "#EE9C7C"], neighbors: [[98, 92, .54, 60], [2, 9, .4, 120, .8]] },
  { slug: "sakura", name: "Sakura", finish: { contrast: 1.03, vivid: 1.05, lift: 1.03 }, accent: "#FFB3C8", sky: ["#8CC4EC", "#5E9ADB", "#4E6FBE"], stem: "#7A5548", neighbors: [[3, 92, .56, 25], [100, 11, .46, 80, .85]] },
  { slug: "dahlia", name: "Dahlia", accent: "#F2512F", sky: ["#3F3A7A", "#251F52", "#120D2C"], glow: "#FFB08A", neighbors: [[3, 92, .54, 15, .85], [100, 9, .42, 40, .7]] },
];
