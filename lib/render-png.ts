import { Resvg } from "@resvg/resvg-js";

export { decodeWebp } from "./decode-webp";

export function renderPng(svg: string, size: number) {
  const renderer = new Resvg(svg, { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } });
  return Uint8Array.from(renderer.render().asPng());
}
