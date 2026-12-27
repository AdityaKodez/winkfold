// How each render is finished, the color of the lines drawn over it and, when they differ, of its shadow and of the root (`base`) and tint (`tone`) of the petals that fill the shapes.
export const flowers = [
  { slug: "alstro", name: "Alstro", motion: "breeze", finish: { contrast: 1.05, vivid: 1.08, lift: 1.05 }, accent: "#F0492E", line: "#C22A20", base: "#FFD2A8" },
  { slug: "magnolia", name: "Magnolia", motion: "weighted", finish: { contrast: 1.04, vivid: 1, lift: 1 }, accent: "#F3E3BE", line: "#B98B52", base: "#E9C27E", tint: 0.12, strokes: { pen: 0.42 } },
  { slug: "cosmos", name: "Cosmos", motion: "breeze", finish: { contrast: 1.08, vivid: 1.06, lift: 1.05 }, accent: "#E2207F", line: "#A30A5C", tint: 0.2 },
  { slug: "sonata", name: "Sonata", motion: "delicate", finish: { contrast: 1.03, vivid: 1.12, lift: 0.98 }, accent: "#F4EFE2", line: "#BD9A5C", base: "#D5CDB8", tone: "#DAD6D2", tint: 0.3 },
  { slug: "lily", name: "Lily", motion: "nod", accent: "#EE3A80", line: "#C01F62", tint: 0.32, stretch: 2.3, strokes: { pen: 0.4 } },
  { slug: "hibiscus", name: "Hibiscus", motion: "breeze", accent: "#FF7A44", line: "#C9431C", base: "#EE4A20", tint: 0.2 },
  { slug: "anemone", name: "Anemone", motion: "delicate", accent: "#5B35DC", line: "#3A1BA6" },
  { slug: "plumeria", name: "Plumeria", motion: "nod", finish: { contrast: 1.03, vivid: 1.08, lift: 0.98, chroma: "4:4:4" }, quality: 80, throat: true, accent: "#FFC860", line: "#C28C55", shadow: "#F2B27A", base: "#F7CB98", tint: 0.1 },
  { slug: "lotus", name: "Lotus", motion: "weighted", accent: "#F2659B", line: "#C23A72", strokes: { bare: 0.18, root: 0.12 } },
  { slug: "poppy", name: "Poppy", motion: "breeze", accent: "#4F9FF0", line: "#1C5FC4", tint: 0.2 },
  { slug: "sakura", name: "Sakura", motion: "delicate", finish: { contrast: 1.03, vivid: 1.05, lift: 1.03 }, accent: "#FFB3C8", line: "#D66A92", base: "#F58FB0", tint: 0.14 },
  { slug: "dahlia", name: "Dahlia", motion: "weighted", accent: "#F2512F", line: "#A8230F", strokes: { sparkle: 0.28 } },
];
