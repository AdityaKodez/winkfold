import { PIXELS_AVATARS as originals } from "../generated/pixels.js";
import { withSeasons } from "./art.js";

// Sprout grows its own details. Keep every step on the original 4-unit grid.
const sprout = {
  spring: `<path fill="#972553" d="M56 4h20v8h8v4h4v16h-4v4h-8v8h-4v4h-16v-4h-4v-8h-8v-4h-4v-16h4v-4h12Z"/>
    <path fill="#FF8CB3" d="M60 4h12v4h4v8h8v12h-4v4h-8v8h-4v4h-8v-4h-4v-8h-8v-4h-4v-12h12v-8h4Z"/>
    <path fill="#FFD9DC" d="M60 8h12v4h-12ZM48 16h8v4h-8ZM76 16h8v4h-8ZM56 32h4v4h-4Z"/>
    <path fill="#FFE358" d="M60 20h12v12h-12Z"/>
    <path fill="#EF672C" d="M60 28h12v4h-12Z"/>`,
  summer: `<path fill="#174731" d="M100 20h8v8h4v4h4v8h4v8h-4v-4h-4v-8h-4v-4h-4v8h-4v8h-4v4h-4v-8h4v-8h4Z"/><g transform="translate(108 40)">
    <path fill="#951C37" d="M4 4h4v-4h12v4h4v4h4v12h-4v4h-4v4h-12v-4h-4v-4h-4v-12h4Z"/>
    <path fill="#F53342" d="M8 0h12v4h4v12h-4v4h-12v-4h-4v-12h4Z"/>
    <path fill="#FFDDD7" d="M8 4h8v4h-4v4h-4Z"/></g><g transform="translate(80 44)">
    <path fill="#951C37" d="M4 4h4v-4h12v4h4v4h4v12h-4v4h-4v4h-12v-4h-4v-4h-4v-12h4Z"/>
    <path fill="#F53342" d="M8 0h12v4h4v12h-4v4h-12v-4h-4v-12h4Z"/>
    <path fill="#FFDDD7" d="M8 4h8v4h-4v4h-4Z"/></g>`,
  autumn: `<path fill="#702817" d="M28 4h16v4h16v4h8v4h8v8h4v12h-4v4h-16v-4h-12v-4h-8v-8h-4v-8h-4v-4h-4Z"/>
    <path fill="#ED5724" d="M28 4h12v4h20v4h8v4h4v4h4v12h-12v-4h-12v-4h-8v-4h-4v-8h-8v-4h-4Z"/>
    <path fill="#FF9E29" d="M28 4h16v4h16v4h8v4h-16v-4h-16v-4h-8Z"/>
    <path fill="#B83416" d="M44 16h12v4h8v4h8v4h-8v-4h-8v-4h-12Z"/>
    <path fill="#F7A21E" d="M88 28v-8h8v-8h8v-4h16v4h12v4h-8v8h-8v8h-12v4h-12v-4h-4Z"/>
    <path fill="#FFDC57" d="M88 24v-4h4v-4h4v-4h8v-4h16v4h8v4h-24v4h-8v4Z"/>
    <path fill="#AB4615" d="M88 32h12v-4h8v-4h12v4h-4v4h-8v4h-16v-4Z"/>`,
  winter: `<path fill="#184759" d="M28 24V8H36V4H48V0H72V4H80V12H84V8H88V4H100V0H120V4H128V8H132V24H124V28H108V24H100V28H84V24H64V28H44V24Z"/>
    <path fill="#ADE6FF" d="M32 20v-8h8v-4h12v-4h16v4h8v8h4v4h-12v-4h-8v8h-12v-4ZM84 24v-8h8v-8h12v-4h12v4h8v4h4v8h-8v4h-8v-4h-16v4Z"/>
    <path fill="#FFFEF8" d="M36 16v-4h4v-4h12v-4h16v4h8v8h-16v4h-8v-4ZM88 20v-4h4v-8h12v-4h12v4h8v8h-8v4h-4v-4h-16v4Z"/>
    <path fill="#BB2038" d="M72 20h16v4h4v12h-4v4h-16v-4h-4v-12h4Z"/>
    <path fill="#FF4241" d="M72 20h12v4h4v8h-4v4h-12Z"/>
    <path fill="#FFF2D6" d="M72 24h8v4h-8Z"/>`,
};

const leafInk = { spring: "#175332", summer: "#175332", autumn: "#733521", winter: "#185042" };

// Place each pin on the existing accessory so it follows that sprite's motion.
const anchors: Record<string, [number, number]> = {
  beret: [40, 40], headphones: [132, 56], "ball-cap": [80, 36],
  beanie: [108, 48], shades: [48, 32], "cat-ears": [116, 44],
  blossom: [120, 36], crown: [80, 40], goggles: [80, 32],
  "bucket-hat": [52, 44], "side-sweep": [44, 36], spark: [52, 36],
  bow: [44, 36], grump: [124, 52], "tilted-nap": [100, 44],
};

const pins = {
  spring: `<path fill="#AA3153" d="M-8-16H8V-8H16V8H8V16H-8V8H-16V-8H-8Z"/>
    <path fill="#FFAFCD" d="M-8-16H8V-8H16V4H8V12H-8V4H-16V-8H-8Z"/>
    <path fill="#FFF1A7" d="M-4-8H4V4H-4Z"/>`,
  summer: `<path fill="#FF790A" d="M-8-16H8V-12H12V-8H16V8H12V12H8V16H-8V12H-12V8H-16V-8H-12V-12H-8Z"/>
    <path fill="#FFDC30" d="M-8-16H8V-12H12V4H8V8H-8V4H-12V-12H-8Z"/>
    <path fill="#FFFADE" d="M-8-12H0V-8H-4V-4H-8Z"/>`,
  autumn: `<path fill="#8F3019" d="M-16-16H0V-12H8V-8H12V8H16V16H8V12H-4V8H-12V0H-16Z"/>
    <path fill="#F4651C" d="M-16-16H0V-12H8V-8H12V4H4V8H-4V4H-12V0H-16Z"/>
    <path fill="#FFBF30" d="M-16-16H-4V-12H0V-8H4V-4H8V0H4V-4H-4V-8H-8V-12H-16Z"/>`,
  winter: `<path fill="#256189" d="M-28 4V-8H-24V-12H-12V-16H-8V-20H12V-16H20V-12H24V-8H28V4H16V8H4V4H-8V8H-16V4Z"/>
    <path fill="#A9DEFF" d="M-24 0V-8H-12V-12H-8V-16H12V-12H20V-4H24V0H16V4H4V0H-8V4H-16V0Z"/>
    <path fill="#FFFDF8" d="M-20-4V-8H-12V-12H-8V-16H12V-12H16V-8H20V-4H12V0H8V-4Z"/>`,
};

const winterTops: Record<string, [number, number]> = {
  beanie: [80, 20], "ball-cap": [76, 28], "bucket-hat": [72, 36],
  beret: [76, 28], headphones: [80, 20], crown: [80, 24], shades: [68, 24],
  goggles: [48, 40], "side-sweep": [88, 24], "tilted-nap": [60, 28],
};

const fabric = { spring: "#573550", summer: "#163869", autumn: "#61312D", winter: "#B31D37" };
const trim = { spring: "#FFA4C7", summer: "#FFD44F", autumn: "#FF852E", winter: "#FFECDB" };
const bands: Record<string, string> = {
  headphones: "M8 76H24V104H8ZM136 76H152V104H136Z",
  beanie: "M20 56H140V64H20Z",
  "bucket-hat": "M32 44H128V52H32Z",
  grump: "M36 52H116V56H36Z",
};

const hats = new Set(["beret", "ball-cap", "beanie", "bucket-hat", "tilted-nap", "headphones"]);

export const PIXELS_AVATARS = withSeasons(originals, ({ body, slug }, season) => {
  const isSprout = slug === "sprout";
  const [x, y] = (season === "winter" && winterTops[slug]) || anchors[slug] || [80, 28];
  const badge = isSprout ? sprout[season] : `<g transform="translate(${x} ${y})">${pins[season]}</g>`;
  const band = bands[slug] ? `<path fill="${trim[season]}" d="${bands[slug]}"/>` : "";
  const ink = isSprout ? leafInk[season] : hats.has(slug) ? fabric[season] : "__INK__";
  return {
    body: body.replace(/(<g data-part="acc">)(.*?)(<\/g><g data-part="face">)/, (_, open, accessory: string, close) =>
      open + accessory.replaceAll("__INK__", ink) + band + badge + close),
  };
});
