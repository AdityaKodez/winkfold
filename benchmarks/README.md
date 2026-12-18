# Winkfold performance measurements

Compared with `abdda80eebd599af7bb10c04a775f4768b7cdd2a` on Windows, December 18, 2026. The biggest improvement comes when a user requests the full library after matching packs, or individual packs after the full library. The ZIP handler can reuse the compressed SVG entries already in its 64-entry cache. A different URL still gets its own correctly named archive and ETag. Custom sizes, backgrounds and non-preset colors bypass that cache as before.

## API handler times

Seven-round medians in milliseconds using Node 24.24.0 with the WASM renderer and a warm shared engine. Each round starts with fresh archive caches. These measure returning the response from the handler and exclude HTTP transfer.

| Workload | Main | PR | Speedup |
| --- | ---: | ---: | ---: |
| Full ZIP after seven matching packs | 52.17 | 1.95 | 26.7× |
| Seven matching packs after full ZIP | 64.51 | 4.07 | 15.9× |
| First full ZIP on an empty archive cache | 60.32 | 52.82 | 1.14× |
| Seven packs on an empty archive cache | 58.23 | 52.36 | 1.11× |
| Exact full ZIP cache hit | 0.352 | 0.243 | 1.45× |
| Exact SVG cache hit | 0.0359 | 0.0308 | 1.17× |
| Exact PNG cache hit | 0.0440 | 0.0333 | 1.32× |

PNG initialization now happens at the first PNG miss. In a single startup sample, route import plus the first SVG went from 156.9 to 16.1 ms. The first subsequent PNG went from 79.2 to 106.9 ms. Startup varies enough that these are illustrative only.

Both runs produced the same SHA-256 digest of the tested headers and bodies, `341e6f45b2af26e25304d219ebeb1baca8810cae1238d0eedfe130f28fd17283`. Separate HTTP checks on the two local Worker builds matched 29 requests covering PNG, SVG, ZIP, invalid seasons and custom exports, including conditional requests for responses with ETags.

## Browser measurements

Five samples per build, route and profile, 80 navigations total. Chromium 156.0.8078.4, Playwright Core 1.64.0, local Vinext production previews, fresh browser contexts, alternating order, warmed servers and external browser requests blocked. Desktop is 1440 × 900 at 1×. Mobile emulates 390 × 844 at 2× with touch and 4× CPU slowdown. Both use loopback networking without throttling. Local previews serve uncompressed assets. Other machine activity and preview overhead add noise.

Each cell shows the median in milliseconds, main → PR. FCP is first contentful paint. LCP is the last largest contentful paint entry observed before sampling. Task time is Chrome's cumulative main-thread task duration, sampled 1.8 seconds after load and font readiness. This window can vary with load duration. These lab measurements cannot establish production percentiles.

| Profile | Page | FCP | LCP | Task time |
| --- | --- | ---: | ---: | ---: |
| desktop | Home | 540 → 440 | 400 → 320 | 1157 → 1039 |
| desktop | Library | 692 → 568 | 692 → 568 | 1326 → 1339 |
| desktop | Docs | 604 → 612 | 604 → 612 | 1564 → 1563 |
| desktop | Sponsor | 388 → 344 | 388 → 344 | 760 → 657 |
| mobile | Home | 952 → 824 | 732 → 624 | 2736 → 2787 |
| mobile | Library | 944 → 1336 | 1012 → 1336 | 4290 → 4692 |
| mobile | Docs | 1176 → 1676 | 1556 → 1676 | 5354 → 5299 |
| mobile | Sponsor | 992 → 884 | 992 → 984 | 2901 → 2382 |

Mobile LCP was 324 ms slower on Library and 120 ms slower on Docs. The Library samples ranged from 708 to 1,228 ms on main and 880 to 1,652 ms on the PR. The decoded initial JavaScript changed by only 142 bytes on both routes. These runs do not demonstrate an overall page speedup.

[Raw browser samples](./browser-samples.csv) include the full timing spread. The Library rows were rerun after removing the grid experiment. The other three routes use the preceding paired run. Among the client JavaScript chunks, only the Library chunk and a chunk mapping file changed on that rebuild. Some checks ran concurrently with the timing suite. Do not attribute differences of a few frames to the patch. In particular, the homepage hero, navigation and Matter.js chunks are byte-identical.

The Sponsor chart combines 28 possible faces into one SVG. The test fixture shows 27 faces. Three of their original URLs were also used outside the chart, so total requests fell from 68 to 45. The last chart resource finished at 1,031 → 752 ms desktop and 1,674 → 1,472 ms mobile, measured from navigation start. This measures resource delivery, not when the chart painted. Median Sponsor task time dropped 14% on desktop and 18% on mobile.

The first Library shape change took 132 → 124 ms on desktop and 784 → 618 ms on mobile. The test clicks Circle, waits for the selected state and first matching avatar, then waits one animation frame. It can include unfinished hydration. It is not a field INP measurement.

## Visual and interaction checks

- All 276 existing SVG assets, both physics bundles, the art version, 15 built stylesheets and nine fonts matched byte for byte. All 28 chart faces matched the original screenshots across seven widths, including a fractional width. Individual image elements, CSS selectors and stagger delays remain in place.
- The inspector reuses its thumbnail strip and header while unrelated controls change. An instrumented component check counted 90 → 0 thumbnail button renders over ten tab changes. A separate exploratory browser test recorded 184 → 135 ms median for mobile tab changes before removing the grid experiment. The inspector code stayed the same.
- Tried early exits for snow contact checks and memoizing more grid components. Removed both. The physics replay matched but full-simulation CPU gains were inconsistent. The grid experiment had worse mobile shape-change timings.
- Next production build, TypeScript, lint, package verification, Library session and inspector E2E, PNG and ZIP checks, and the Vinext Worker build passed locally.
- Controlled Chromium pixel comparisons matched 23 of 24 captures. The comparison used the same star count, seeded randomness, a fixed CSS animation time and locally served build assets. For these captures only, the harness allowed optional fonts to swap in so the same face could finish loading on both sides. Uncontrolled loads sometimes used different fallback fonts. No application font settings changed.
- All Library, inspector, Docs, Sponsor and reduced-motion Home comparisons matched. The animated desktop homepage differed by 6,391 pixels. Even repeat runs of the baseline differed on moving frames. There is no guarantee of pixel identity across animation frames, cold font loads or untested browsers.

## Reproduction

Use separate directories for the baseline and the PR with the same Node version. In each, run `npm ci` then `npm run build:vinext`. Use matching environment settings and omit private sponsor, payment and analytics credentials. Copy the PR's `scripts/bench-avatar-api.mjs` into the same location in the baseline directory. Run the following in each directory.

```sh
node scripts/bench-avatar-api.mjs --wasm
```

Start each preview in its own terminal, using port 4491 for main and 4492 for the PR.

```sh
npm run start:vinext -- --host 127.0.0.1 --port 4491 --strictPort
npm run start:vinext -- --host 127.0.0.1 --port 4492 --strictPort
```

The two browser scripts use an optional local installation of `playwright-core@1.64.0` and its Chromium browser. Set `CHROME_PATH` to use an installed Chrome executable. Run these commands from the PR directory, replacing the example baseline directory as needed.

```sh
npm install --no-save --package-lock=false playwright-core@1.64.0
node node_modules/playwright-core/cli.js install chromium
node scripts/verify-audience-art.mjs
node scripts/bench-pages.mjs http://127.0.0.1:4491 http://127.0.0.1:4492 5 pages.json
node packages/avatars/scripts/bench-engine.mjs ../base/packages/avatars/dist packages/avatars/dist
```

The engine benchmark compares SVG output directly before measuring 31 alternating pairs per workload. The API benchmark also supports the native renderer by omitting `--wasm`. Keep CPU-intensive builds and other benchmarks separate from timed runs where possible.
