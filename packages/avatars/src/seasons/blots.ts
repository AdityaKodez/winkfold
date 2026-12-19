import { BLOTS_ART as originals } from "../generated/blots-art.js";
import { withSeasonalColors } from "./colors.js";

export const BLOTS_ART = withSeasonalColors(originals);
