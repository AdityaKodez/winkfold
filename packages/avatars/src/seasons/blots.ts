import { BLOTS_ART as originals } from "../generated/blots-art.js";
import { withSeasons } from "./art.js";

// Change the paper with the season, leaving the ink drawing untouched.
const paper = {
  spring: ["#FFBDD3", "#C5EEAB", "#FFE691", "#D8C6FF", "#ABE5D8"],
  summer: ["#FFB475", "#85DDF5", "#FFDE58", "#F69794", "#85E8BD"],
  autumn: ["#E9A476", "#E5BD76", "#BECD90", "#F3AA97", "#DABAA0"],
  winter: ["#B4D7FA", "#D4CCF8", "#AEE8EC", "#F5CBDD", "#D8E3F3"],
};
const indexById = new Map(originals.map((item, index) => [item.id, index]));

export const BLOTS_ART = withSeasons(originals, (item, season) => ({
  defaultBg: paper[season][(indexById.get(item.id) ?? 0) % paper[season].length],
}));
