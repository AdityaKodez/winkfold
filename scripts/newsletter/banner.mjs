import { readFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";
import { decodeWebp } from "../../lib/decode-webp.js";

const root = new URL("../../", import.meta.url);
const width = 1200;
const height = 440;

// Center x, bottom, size and tilt. The first three stand in front, where the issue's own
// avatars go. The last six look over their shoulders.
const crowd = [
  [452, 436, 212, -6], [806, 436, 204, 7], [112, 436, 196, -9],
  [284, 436, 150, 10], [634, 436, 156, -11], [966, 436, 148, -8], [1100, 436, 192, 9],
  [198, 268, 146, 6], [364, 254, 132, -12], [548, 226, 158, 9], [714, 248, 138, -7], [888, 238, 154, 11], [1034, 262, 136, -10],
];

async function avatarImage(id, [x, bottom, size, tilt]) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)) throw new Error(`Invalid avatar ID: ${id}`);
  const [pack, slug] = id.split("/");
  const file = new URL(`packages/avatars/assets/${pack}/still/${slug}.svg`, root);
  // Rasterize each source independently so its filters, clip paths and JPEGs stay local.
  const image = new Resvg(await decodeWebp(await readFile(file, "utf8")), {
    fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false },
  }).render().asPng();
  // A tilted square reaches further than a circle. Keep its corners inside the image.
  const turn = Math.abs(tilt) * Math.PI / 180;
  const reach = Math.ceil(size / 2 * (Math.cos(turn) + Math.sin(turn))) + 1;
  const cx = Math.min(width - reach, Math.max(reach, x));
  const cy = Math.min(height - reach, Math.max(reach, bottom - size / 2));
  return `<image x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}"
    transform="rotate(${tilt} ${cx} ${cy})" href="data:image/png;base64,${image.toString("base64")}"/>`;
}

// The rest of the issue's packs fill in behind its own avatars, repeating only in small packs.
async function cast(leads) {
  const catalog = JSON.parse(await readFile(new URL("packages/avatars/catalog.json", root), "utf8"));
  const packs = [...new Set(leads.map(id => id.split("/")[0]))];
  const rest = packs.map(pack => {
    const ids = catalog.filter(entry => entry.pack === pack && !leads.includes(entry.id)).map(entry => entry.id);
    // Alternate between the end and the start of the pack, since catalog neighbors often share a color.
    return ids.map((_, i) => i % 2 ? ids[(i - 1) / 2] : ids[ids.length - 1 - i / 2]);
  });
  const longest = Math.max(...rest.map(ids => ids.length));
  const all = [...leads, ...Array.from({ length: longest }, (_, i) => rest.map(ids => ids[i])).flat().filter(Boolean)];
  return crowd.map((_, i) => all[i % all.length]);
}

/** The pack's faces gathered along the bottom of the email, on a transparent ground. */
export async function renderBanner(issue) {
  const leads = issue.avatars.slice(0, 3);
  if (!leads.length) throw new Error("A banner needs at least one avatar");
  const ids = await cast(leads);
  const images = await Promise.all(ids.map((id, i) => avatarImage(id, crowd[i])));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${images.reverse().join("\n")}</svg>`;
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
}
