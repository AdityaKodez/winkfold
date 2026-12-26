// The package's /art entry lists every pack, and the Cloudflare build loads whatever an entry
// lists. These direct imports let a page that shows one pack skip the artwork for the others.
export { buildAvatarSvg, escapeXml, isSeasonless } from "../packages/avatars/dist/engine.js";
export { PALETTES } from "../packages/avatars/dist/palettes.js";
export { SEASONS, resolveSeason } from "../packages/avatars/dist/seasons/calendar.js";
