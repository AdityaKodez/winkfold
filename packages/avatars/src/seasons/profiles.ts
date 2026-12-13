import { PROFILES_AVATARS as originals } from "../generated/profiles.js";
import { withSeasons } from "./art.js";

// A small enamel pin on the side facing away from the eye.
const pins = {
  spring: `<path fill="#388663" d="M-6 3Q-12-9-21-6Q-19 7-6 3Z"/>
    <path fill="#F56187" d="M-4-5C-6-16 9-13 6-4C16-7 15 8 6 5C7 15-7 13-6 5C-15 7-14-8-4-5Z"/>
    <circle r="4.4" fill="#FFD663"/>`,
  summer: `<path d="M-12 0H12A12 12 0 0 1-12 0Z" fill="#288361"/>
    <path d="M-10 0H10A10 10 0 0 1-10 0Z" fill="#FAE9AA"/>
    <path d="M-8.5 0H8.5A8.5 8.5 0 0 1-8.5 0Z" fill="#F4574F"/>
    <path stroke="#492021" stroke-width="1.8" d="M-4 2L-3 4M3 3L2 5"/>`,
  autumn: `<path fill="#CF512C" d="M-9 7C-14-3-6-10 10-11Q12 10-9 7Z"/>
    <path d="M-12 11L4-4M-5 4V-3" stroke="#FFD284" stroke-width="2" fill="none"/>`,
  winter: `<path fill="#137255" d="M0 2Q-12 6-17-8Q-4-12 0 2ZM0 2Q0-12 13-14Q15-1 0 2Z"/>
    <circle cx="-3" cy="3" r="5.6" fill="#DC3043"/><circle cx="6" cy="5" r="5" fill="#FA554B"/>
    <circle cx="-4" cy="1" r="1.8" fill="#FFE6CD"/>`,
};

export const PROFILES_AVATARS = withSeasons(originals, ({ body, slug }, season) => {
  const y = slug === "flower-bob" || slug === "yellow-bow" ? 51 : 32;
  const detail = `<g transform="translate(89 ${y}) rotate(-16)">${pins[season]}</g>`;
  return { body: body + detail };
});
