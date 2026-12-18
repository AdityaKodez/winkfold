// Run against two local production builds. See the performance report for setup.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const [before, after, count = "5", output = "pages.json", routeFilter] = process.argv.slice(2);
const routes = ["/", "/library", "/docs", "/sponsor"];
assert(!routeFilter || routes.includes(routeFilter), "Unknown route");
const runs = Number(count);
assert(Number.isInteger(runs) && runs > 0);
for (const url of [before, after]) {
  assert.equal(new URL(url).hostname, "127.0.0.1", "Use local production builds");
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const results = { browser: browser.version(), runs, samples: [] };
const profiles = {
  desktop: { width: 1440, height: 900, cpu: 1 },
  mobile: { width: 390, height: 844, cpu: 4 },
};
function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function measure(origin, route, profile) {
  const { width, height, cpu } = profiles[profile];
  const mobile = profile === "mobile";
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    page.on("response", response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await page.addInitScript(() => {
      window.lcp = 0;
      new PerformanceObserver(list => {
        window.lcp = list.getEntries().at(-1).startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    const response = await page.goto(origin + route);
    assert.equal(response.status(), 200);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(1800);
    const sample = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource").filter(r => r.name.startsWith(location.origin + "/"));
      return {
        ttfb: nav.responseStart, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
        lcp: window.lcp, html: nav.decodedBodySize, requests: resources.length + 1,
        js: resources.filter(r => new URL(r.name).pathname.endsWith(".js")).reduce((n, r) => n + r.decodedBodySize, 0),
      };
    });
    assert(sample.lcp && sample.fcp && sample.js, JSON.stringify(sample));
    const { metrics } = await cdp.send("Performance.getMetrics");
    sample.task = 1000 * metrics.find(m => m.name === "TaskDuration").value;
    if (route === "/library") {
      sample.shape = await page.evaluate(async () => {
        const start = performance.now();
        const button = document.querySelector('button[role="radio"][aria-label="Circle"]');
        button.click();
        while (button.getAttribute("aria-checked") !== "true" ||
          !document.querySelector('[data-avatar-card] svg[data-wf-shape="circle"]')) {
          if (performance.now() - start > 5000) throw Error("Shape did not change");
          await new Promise(requestAnimationFrame);
        }
        await new Promise(requestAnimationFrame);
        return performance.now() - start;
      });
    } else if (route === "/sponsor") {
      sample.chart = await page.evaluate(async () => {
        const faces = Array.from(document.querySelectorAll(".wf-sponsor-faces img"));
        if (!faces.length) throw Error("Missing chart");
        await Promise.all(faces.map(i => i.decode()));
        const urls = new Set(faces.map(i => i.currentSrc.split("#")[0]));
        const resources = performance.getEntriesByType("resource").filter(r => urls.has(r.name.split("#")[0]));
        if (!resources.length) throw Error("Missing chart timings");
        return Math.max(...resources.map(r => r.responseEnd));
      });
    }
    assert.deepEqual(errors, []);
    return sample;
  } finally {
    await context.close();
  }
}

try {
  for (const profile of Object.keys(profiles)) {
    for (const route of routeFilter ? [routeFilter] : routes) {
      for (const origin of [before, after]) {
        const response = await fetch(origin + route);
        assert.equal(response.status, 200);
        await response.arrayBuffer();
      }
      for (let i = 0; i < runs; i++) {
        for (const build of i % 2 ? ["after", "before"] : ["before", "after"]) {
          const metrics = await measure(build === "before" ? before : after, route, profile);
          results.samples.push({ profile, route, build, metrics });
          await writeFile(output, JSON.stringify(results, null, 2));
        }
      }
      for (const build of ["before", "after"]) {
        const rows = results.samples.filter(s => s.route === route && s.profile === profile && s.build === build);
        console.log(profile, route, build, Object.fromEntries(Object.keys(rows[0].metrics)
          .map(k => [k, Math.round(median(rows.map(row => row.metrics[k])))])));
      }
    }
  }
} finally {
  await browser.close();
}
