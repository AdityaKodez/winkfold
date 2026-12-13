import { BLOCKS_AVATARS as originals } from "../generated/blocks.js";
import type { Season } from "./calendar.js";
import { withSeasons } from "./art.js";

// Geometric edges sit behind the expression. Leave the center of the tile clear.
const borders = {
  spring: `<path fill="#FFF2DD" d="M0 140Q30 140 26 170Q52 151 65 176Q70 187 60 200H0Z"/>
    <circle fill="#FFAA1B" cx="13" cy="188" r="20"/>
    <path fill="#FFE4EE" d="M200 38Q174 38 180 20Q158 24 158 0H200Z"/>`,
  summer: `<path fill="#FFA02E" d="M0 126A74 74 0 0 1 74 200H0Z"/>
    <path fill="#FFEC6B" d="M0 146A54 54 0 0 1 54 200H0Z"/>
    <path fill="#FFF5D5" d="M0 168A32 32 0 0 1 32 200H0Z"/>`,
  autumn: `<path fill="#F26922" d="M0 124L74 200H0Z"/><path fill="#FFBF38" d="M0 124V200H37V162Z"/>
    <path fill="#FFE7A6" d="M0 162L38 200H0Z"/><path fill="#F38C23" d="M200 0L161 0L200 39Z"/>`,
  winter: `<path fill="#ABE1FF" d="M0 140L56 179L144 190L200 158V200H0Z"/>
    <path fill="#F3FDFF" d="M0 171L85 195L155 182L200 189V200H0Z"/>
    <path fill="#F3FDFF" d="M13 134H23V144H13ZM176 147H184V155H176Z"/>`,
};
// Keep distinct colors for all seven original tiles in a group.
const colors: Record<string, Record<Season, string>> = {
  "#FB0F0F": { spring: "#FB7D7D", summer: "#FF6251", autumn: "#D95440", winter: "#E56B85" },
  "#108DFB": { spring: "#59B4E6", summer: "#12B6D7", autumn: "#41948C", winter: "#6389FA" },
  "#743FE5": { spring: "#A38CEB", summer: "#705FEC", autumn: "#B662CA", winter: "#A775E6" },
  "#D9FB10": { spring: "#BCD538", summer: "#2ECF9B", autumn: "#80B453", winter: "#39BDBC" },
  "#FF6A00": { spring: "#FFAD61", summer: "#FF9446", autumn: "#EAA333", winter: "#EC9F58" },
  "#00D85A": { spring: "#34C395", summer: "#3984FA", autumn: "#85A258", winter: "#43AB8B" },
  "#FA167F": { spring: "#F8749D", summer: "#FB639F", autumn: "#CE427D", winter: "#DF76CC" },
};

export const BLOCKS_AVATARS = withSeasons(originals, ({ body, defaultBg }, season) => {
  const paint = colors[defaultBg]?.[season] ?? defaultBg;
  const detail = `<defs><clipPath id="__ART_ID__-trim"><rect width="200" height="200" rx="__RX__"/></clipPath></defs><g clip-path="url(#__ART_ID__-trim)">${borders[season]}</g>`;
  return { body: body.replace('fill="__BG__"/>', 'fill="__BG__"/>' + detail), defaultBg: paint };
});
