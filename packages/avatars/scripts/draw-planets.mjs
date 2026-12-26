// Run explicitly to regenerate the editable SVG pairs. No runtime texture dependencies.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { render, worlds } from "./planet-surfaces.mjs";

const root = new URL("../assets/planets/", import.meta.url);
const catalog = new URL("../catalog.json", import.meta.url);
const entries = JSON.parse(await readFile(catalog, "utf8")).filter(row => row.pack !== "planets");
const hex = rgb => "#" + rgb.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase();
// Match the contrast of bright and dark worlds without letting rare glints
// flatten the clouds. Both moving layers share this curve to avoid pulsing.
function toneMatrix(pixels) {
  const tones = [];
  for (let j = 0; j < pixels.length; j += 4) {
    tones.push((.3 * pixels[j] + .5 * pixels[j + 1] + .2 * pixels[j + 2]) / 255);
  }
  tones.sort((a, b) => a - b);
  const low = tones[Math.floor(tones.length * .02)];
  const high = tones[Math.floor(tones.length * .98)];
  const scale = Math.min(1.8, .69 / (high - low));
  const offset = .45 - scale * (high + low) / 2;
  // Reserve the last third of the input range for the much brighter rim.
  // Restore midtone contrast below and roll off highlights before blending.
  const row = [.3 * scale, .5 * scale, .2 * scale, 0, offset].map(n => +(n / 1.5).toFixed(3)).join(" ");
  return (row + " ").repeat(3) + "0 0 0 1 0";
}
const toneCurve = Array.from("RGB", channel =>
  `<feFunc${channel} type="table" tableValues=".02 .16 .30 .45 .60 .745 .85 .91 .945 .97 .985"/>`
).join("");
for (const dir of ["animated", "still"]) await mkdir(new URL(dir + "/", root), { recursive: true });

for (const [i, world] of worlds.entries()) {
  const { name: slug, palette, air, light, lx, ly } = world;
  const name = slug[0].toUpperCase() + slug.slice(1);
  const id = "wf-planets-" + slug;
  const defaultBg = hex(palette[Math.floor(palette.length / 2)]);
  entries.push({id:"planets/"+slug, pack:"planets", name, src:"/art/planets/animated/"+slug+".svg", still:"/art/planets/still/"+slug+".svg", slug, defaultBg});
  const texture = async (data, size) => {
    const bytes = await sharp(data, {raw:{width:size,height:size,channels:4}}).removeAlpha()
      .jpeg({ quality: 79, mozjpeg: true }).toBuffer();
    return "data:image/jpeg;base64," + bytes.toString("base64");
  };
  const pixels = render(i, 128, 0, true);
  const base = await texture(pixels, 128);
  const flow = await texture(render(i, 80, .5, true), 80);
  const tones = toneMatrix(pixels);
  const duration = 7 + i * 7 % 13 / 4;
  const wind = "wf-planets-wind-" + i % 5;
  const tilt = [2,12,-7,9,-4][i % 5];
  const style = `<style>
@media (prefers-reduced-motion: no-preference) {
  [data-avatar="planets-${slug}"] [data-part] { transform-origin: 50px 50px; }
  [data-avatar="planets-${slug}"] [data-part="wind"] { animation: ${wind} ${duration}s ease-in-out infinite; }
  [data-avatar="planets-${slug}"] [data-part="current"] { animation: wf-planets-current ${duration}s ease-in-out infinite; }
  @keyframes ${wind} {
    0%,100% { transform: translate(0,0) rotate(0deg) scale(1); }
    30% { transform: translate(2px,-2px) rotate(${tilt}deg) scale(1.21); }
    66% { transform: translate(-3px,2px) rotate(${-tilt/2}deg) scale(1.15); }
  }
  @keyframes wf-planets-current {
    0%,100% { opacity: 0; transform: translate(-5px,2px) scale(1.14); }
    48% { opacity: .91; transform: translate(0,0) scale(1); }
    83% { opacity: .18; transform: translate(5px,-2px) scale(1.13); }
  }
}
</style>`;
  // Position the key light at the limb, with a narrower glint and reflected light opposite.
  const dir = i === 0 ? [0.26, 0.966] : [lx, ly];
  const glow = hex(air.map((v, j) => Math.round(v * .56 + light[j] * .44)));
  const shadow = i === 0 ? .02 : [8,11].includes(i) ? .62 : .35;
  const [dx,dy] = dir;
  const pct = n => Math.round(50+50*n)+"%";
  // Let the strongest light fall off along a flat side, even for a low sun.
  const lowSun = slug === "opal" || slug === "umbra";
  const source = `cx="${pct(1.28 * dx)}" cy="${pct(1.28 * dy)}"`;
  const frame = '<circle cx="50" cy="50" r="50"/>';
  const image = (href, part) => `<image data-part="${part}" x="-2" y="-2" width="104" height="104" href="${href}"${part==="current" ? ' opacity="0"' : ""}/>`;
  for (const kind of ["animated","still"]) {
    const animated = kind === "animated";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-labelledby="${id}-title" data-avatar="planets-${slug}">
<title id="${id}-title">${name}</title>
${animated ? style : ""}
<defs>
  <clipPath id="${id}-clip">${frame}</clipPath>
  <filter id="${id}-color" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
    <feColorMatrix values="${tones}"/>
    <feComponentTransfer result="tone">${toneCurve}</feComponentTransfer>
    <feFlood flood-color="${defaultBg}" flood-opacity=".85"/>
    <feBlend in2="tone" mode="overlay"/>
  </filter>
  <radialGradient id="${id}-bloom" ${source} r="${lowSun ? 42 : 53}%">
    <stop stop-color="${hex(light)}" stop-opacity=".72"/>
    <stop offset=".28" stop-color="${hex(air)}" stop-opacity=".38"/>
    <stop offset=".64" stop-color="${hex(air)}" stop-opacity=".08"/>
    <stop offset="1" stop-color="${hex(air)}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="${id}-rim" ${source} r="${lowSun ? 52 : 77}%">
    <stop stop-color="${hex(light)}"/>
    <stop offset=".22" stop-color="${hex(light)}" stop-opacity=".94"/>
    <stop offset=".54" stop-color="${glow}" stop-opacity=".68"/>
    <stop offset=".84" stop-color="${hex(air)}" stop-opacity=".16"/>
    <stop offset="1" stop-color="${hex(air)}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-shade" x1="${pct(-dx)}" y1="${pct(-dy)}" x2="${pct(dx)}" y2="${pct(dy)}">
    <stop stop-color="${hex(palette[0])}" stop-opacity="${shadow}"/>
    <stop offset=".44" stop-color="${hex(palette[0])}" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="${id}-scatter" cx="${pct(-dy)}" cy="${pct(dx)}" r="${lowSun ? 25 : 38}%">
    <stop stop-color="${hex(light)}" stop-opacity=".88"/>
    <stop offset=".4" stop-color="${hex(air)}" stop-opacity=".63"/>
    <stop offset="1" stop-color="${hex(air)}" stop-opacity="0"/>
  </radialGradient>
  <filter id="${id}-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".865" seed="${i+9}" numOctaves="2"/>
    <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2 0 0 0 -.58"/>
  </filter>
  <filter id="${id}-mist" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="6.6"/></filter>
  <filter id="${id}-soft" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2.7"/></filter>
  <filter id="${id}-haze" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.15"/></filter>
</defs>
<g clip-path="url(#${id}-clip)">
<g filter="none">
  ${image(base, "wind")}
  ${animated ? image(flow, "current") : ""}
  <rect width="100" height="100" fill="url(#${id}-shade)"/>
  <rect width="100" height="100" fill="url(#${id}-bloom)"/>
  <rect width="100" height="100" filter="url(#${id}-grain)" opacity=".038"/>
  <g fill="none" stroke="url(#${id}-rim)">
    <g stroke-width="13" filter="url(#${id}-mist)">${frame}</g>
    <g stroke="url(#${id}-scatter)" stroke-width="7" filter="url(#${id}-soft)">${frame}</g>
    <g stroke-width="3.15" filter="url(#${id}-haze)">${frame}</g>
    <g stroke-width=".84" opacity=".72">${frame}</g>
  </g>
</g>
</g>
</svg>
`;
    await writeFile(new URL(kind + "/" + slug + ".svg", root), svg);
  }
}
await writeFile(catalog, JSON.stringify(entries, null, 2)+"\n");
