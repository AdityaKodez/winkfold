// Compare the chart fragments against all original images, including unused slots.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { audiencePages } from "../lib/audience-pages.js";

const faces = audiencePages.flatMap(({ pack, faces }) => faces.map(slug => ({
  original: `/art/${pack}/still/${slug}.svg`,
  fragment: `/art/audience.svg#${pack}-${slug}`,
})));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", async route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: '<body style="margin:0">' });
    const body = await readFile(new URL(`../public${pathname}`, import.meta.url));
    await route.fulfill({ contentType: "image/svg+xml", body });
  });
  await page.goto("http://127.0.0.1/");
  for (const width of [16, 23, 28, 29.39, 44, 56, 100]) {
    const render = async key => {
      await page.evaluate(async ({ sources, width }) => {
        document.body.replaceChildren(...sources.map(src => {
          const image = new Image();
          image.style.width = width + "px";
          image.src = src;
          return image;
        }));
        await Promise.all([...document.images].map(image => image.decode()));
      }, { sources: faces.map(face => face[key]), width });
      return page.screenshot();
    };
    const original = await render("original");
    assert(original.equals(await render("fragment")), `Audience chart pixels differ at ${width}px`);
  }
  console.log(`Matched all ${faces.length} chart faces at seven widths.`);
} finally {
  await browser.close();
}
