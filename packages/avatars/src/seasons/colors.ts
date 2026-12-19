import type { CompiledAvatar } from "../generated/types.js";
import { withSeasons } from "./art.js";

const colors = {
  spring: ["#FFBDD3", "#C5EEAB", "#FFE691", "#D8C6FF", "#ABE5D8"],
  summer: ["#FFB475", "#85DDF5", "#FFDE58", "#F69794", "#85E8BD"],
  autumn: ["#E9A476", "#E5BD76", "#BECD90", "#F3AA97", "#DABAA0"],
  winter: ["#B4D7FA", "#D4CCF8", "#AEE8EC", "#F5CBDD", "#D8E3F3"],
};

export function withSeasonalColors(originals: readonly CompiledAvatar[]) {
  const indexById = new Map(originals.map((item, index) => [item.id, index]));
  return withSeasons(originals, (item, season) => ({
    defaultBg: colors[season][(indexById.get(item.id) ?? 0) % colors[season].length],
  }));
}
