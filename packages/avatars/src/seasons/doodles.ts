import { DOODLES_AVATARS as originals } from "../generated/doodles.js";
import { withSeasons } from "./art.js";

const doodles = {
  spring: `<path fill="#349456" d="M2 3Q-6 7 -14 0Q-5 -5 2 3Z"/>
    <path fill="#FFE6EB" d="M0-3C-8-14-13 1-5 1C-14 8-2 13 0 5C4 15 14 6 6 2C16-1 9-12 4-5C6-15-6-12 0-3Z"/>
    <circle fill="#FFAC18" cx="1" r="3"/>`,
  summer: `<circle r="6.6" fill="#FFE767"/><path fill="none" d="M0-10L1-14M8-7L11-9M10 1L14 2M6 9L8 12M-4 10L-5 13M-9 5L-13 7M-10-4L-13-5M-6-9L-8-12"/>`,
  autumn: `<path fill="#EA6330" d="M-9 7Q-12-7 10-11Q14 7-9 7Z"/><path fill="none" d="M-13 10L4-3M-4 3L-3-3"/>`,
  winter: `<path fill="#FCFEFF" d="M-14 3C-16-1-13-5-9-5C-7-12 1-11 4-7C10-8 17-1 14 4C12 8 6 4 4 4C1 4 2 10-2 9C-6 9-3 3-8 4Q-13 6-14 3Z"/>`,
};
const paint = {
  spring: ["#F2A2BC", "#B6DE8E"], summer: ["#69D9D5", "#FFAD61"],
  autumn: ["#FFA054", "#F4C35D"], winter: ["#86C8EF", "#B2B0FA"],
};

export const DOODLES_AVATARS = withSeasons(originals, ({ body, defaultBg }, season) => {
  const warm = defaultBg === "#EE774D";
  const x = warm ? 33 : 67;
  const detail = `<g transform="translate(${x} 16) rotate(${warm ? -18 : 18}) scale(.83)" stroke="#302649" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${doodles[season]}</g>`;
  return {
    defaultBg: paint[season][warm ? 0 : 1],
    body: body.replace("__BLOB__", "__BLOB__" + detail),
  };
});
