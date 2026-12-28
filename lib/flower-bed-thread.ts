import { createBed, type BedInput, type SpeciesId } from "./flower-bed-engine";

type Start = { canvas: OffscreenCanvas; species: SpeciesId; reducedMotion: boolean };
let bed: ((input: BedInput) => void) | undefined;

addEventListener("message", ({ data }: MessageEvent<Start | BedInput>) => {
  if ("canvas" in data) bed = createBed(data.canvas, data.species, data.reducedMotion, (label) => postMessage(label));
  else bed?.(data);
});
