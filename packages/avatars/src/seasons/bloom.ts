import { BLOOM_AVATARS as originals } from "../generated/bloom.js";
import { withSeasons } from "./art.js";

// Paper plus the four overlapping washes, from the back to the highlight.
const washes = {
  spring: ["#FEF4D0", ["#A0DE52", 22, 77, 55], ["#22B489", 84, 116, 53], ["#FF68A6", 92, 25, 54], ["#F2A0F5", 30, 14, 45]],
  summer: ["#FFE884", ["#FC490F", 24, 100, 60], ["#FFBF00", 90, 85, 62], ["#FEF99C", 44, 48, 57], ["#3CDCDA", 104, 21, 54]],
  autumn: ["#FFE1B0", ["#C9300D", 108, 64, 58], ["#FF9113", 28, 50, 68], ["#8E345A", 45, 111, 66], ["#FFDE87", 77, 33, 54]],
  winter: ["#D2EDFF", ["#6352F4", 36, 101, 59], ["#1485F1", 111, 60, 62], ["#72F6EE", 40, 25, 60], ["#F6DEFF", 55, 57, 43]],
} as const;

export const BLOOM_AVATARS = withSeasons(originals, ({ body, slug }, season) => {
  const [defaultBg, ...lights] = washes[season];
  const mirror = ["peeking", "drowsy", "smirk", "oops"].includes(slug);
  let index = 0;
  const painted = body.replace(/<radialGradient .*?<\/radialGradient>/g, gradient => {
    const [color, x, y, r] = lights[index++];
    return gradient
      .replace(/cx="[^"]+" cy="[^"]+" r="[^"]+"/, `cx="${mirror ? 128 - x : x}" cy="${y}" r="${r}"`)
      .replace(/stop-color="[^"]+"/g, `stop-color="${color}"`);
  });
  return { body: painted, defaultBg };
});
