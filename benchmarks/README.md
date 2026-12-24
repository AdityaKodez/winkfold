# Winkfold performance measurements

Compared against `origin/main` (`abdda80eebd599af7bb10c04a775f4768b7cdd2a`) on Linux x86_64, December 18, 2026 (Node v24.22.3, Google Chrome 159.0.8154.58).

## Summary of optimizations

- **`@winkfold/avatars` package & CSS diet**
  - Split generated pack data into pure SVG art (`<pack>-art.ts`) and CSS tuples (`<pack>-css.ts`), exposing tree-shakeable subpaths `@winkfold/avatars/art`, `@winkfold/avatars/art/react`, and `@winkfold/avatars/interact` while keeping every existing export backwards-compatible.
  - Flattened `buildAvatarStylesheet` to eliminate 591 nested `:is([data-wf-motion=...])` selector expansions without breaking Blink's MatchedPropertiesCache or using universal `*` selectors, shrinking `styles.css` from 262.0 KB to 200.2 KB (-23.6% raw; 24.7 KB gzip, under the 26 KB budget).
- **Route JS/CSS & Server Component rendering**
  - Switched `/library/[pack]`, `/docs/boring-avatars-alternative`, and `/docs` subpath rows to Server Component rendering via `@winkfold/avatars/server` paired with a lightweight delegated `<InteractiveAvatarZone>`, cutting `/library/doodles` decoded JS by 457 KB (-41%) and CSS by 102 KB (-27%).
  - Extracted 31 KB of `.wf-inspector-*` styles into a lazy stylesheet loaded only with `AvatarInspector`.
  - Replaced 166 heavy `<Avatar>` mounts on `/library` (138 grid cards, 28 shape matrix cells, 7 playground avatars) and the carrot harvest avatar with cached zero-hook SVG rendering + delegated pointer/click handling, dropping `avatar-renderer` from `/library`'s initial bundle (-188 KB JS, -102 KB CSS).
  - Updated visible packs on shape switch synchronously before paint while draining offscreen packs one per animation frame; paused offscreen pack animations via `IntersectionObserver`.
  - Added `content-visibility: auto` on below-the-fold `/docs` sections and `.wf-fame-section`, lazy-loaded `tracwell` on idle and `ice-shatter` on logo interaction, gated `WateringGarden`'s 300 ms expiry timer to active blooms, and deferred `GardenIllustration`'s 22-spring setup until viewport entry.
  - Added `/art/audience.svg` to `next.config.mjs` immutable versioned `Cache-Control` headers (`public, max-age=31536000, immutable`).
- **Homepage physics & runtime**
  - Deferred `matter-js` + `physics-simulation` import by one animation frame, batched layout reads before snowbank canvas mutations, deferred `field-animated.json` until after `field-still.json`, minted Blob URLs lazily per piece, added fast horizontal bounds rejection in `SnowBank.press`, and paused `BridgeWalker` when `document.hidden`.
- **Avatar API & ZIP archive reuse**
  - Deferred Resvg WASM initialization until the first PNG miss, reused compressed SVG entries across matching full-library and pack ZIP requests, and switched `lib/avatar-api.ts` and `lib/library-palettes.ts` to `@winkfold/avatars/art`.

## API handler times

Seven-round medians in milliseconds using Node v24.22.3 with the WASM renderer and a warm shared engine. Each round starts with fresh archive caches. Both builds produced the exact same response digest (`e3b2e14e8d0cbd2bf610bf1b37fc4a23077de3916dfc295602539c0befa89e82`).

| Workload | Main (ms) | PR (ms) | Speedup |
| --- | ---: | ---: | ---: |
| Full ZIP after seven matching packs | 14.08 | 0.79 | 17.9× |
| Seven matching packs after full ZIP | 14.62 | 0.94 | 15.5× |
| Import + first SVG (startup sample) | 14.66 | 4.85 | 3.0× |
| First PNG after SVG (startup sample) | 25.58 | 36.22 | 0.71× |
| Seven packs on an empty archive cache | 15.06 | 13.77 | 1.09× |
| First full ZIP on an empty archive cache | 15.36 | 14.83 | 1.04× |
| Exact SVG cache hit | 0.0097 | 0.0084 | 1.15× |
| Exact PNG cache hit | 0.0113 | 0.0110 | 1.03× |

## Engine benchmarks

31 alternating paired rounds per workload against `origin/main` (`packages/avatars/scripts/bench-engine.mjs`). All five SVG rendering workloads matched `origin/main` byte for byte (identical SHA-256 digests).

| Workload | Calls | Main (ms) | PR (ms) | Median paired speedup | Wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| `markup` | 25,600 | 15.33 | 12.27 | 1.260× | 29 / 31 |
| `seeded` | 25,600 | 29.19 | 26.05 | 1.123× | 30 / 31 |
| `catalog` | 20,700 | 23.36 | 22.62 | 1.097× | 23 / 31 |
| `interactive` | 13,800 | 33.65 | 32.04 | 1.053× | 28 / 31 |
| `prefixed` | 20,700 | 19.19 | 18.60 | 1.030× | 27 / 31 |

## Browser measurements (Vinext production previews)

Five alternating paired samples per build, route, and profile (100 navigations total) on local Vinext production previews (`vite preview`), fresh browser contexts per navigation, warmed servers, and external requests blocked. Desktop is 1440 × 900 at 1×; mobile emulates 390 × 844 at 2× with touch and 4× CPU slowdown.

Each cell shows the 5-round median, `main → PR`. `Task` and `Recalc` are Chrome's cumulative `TaskDuration` and `RecalcStyleDuration` sampled 1.8 s after `load` and `document.fonts.ready`. Full raw samples are in [browser-samples.csv](./browser-samples.csv).

| Profile | Route | FCP (ms) | LCP (ms) | Task (ms) | Recalc (ms) | JS (KB) | CSS (KB) | Extra |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| desktop | `/` | 152 → 124 | 144 → 124 | 484 → 476 | 77 → 80 | 793 → 771 | 60.7 → 60.7 | - |
| desktop | `/library` | 168 → 176 | 168 → 176 | 593 → 611 | 90 → 119 | 1,189 → 1,001 | 384 → 282 | Shape: 61 → 33 ms (-46%) |
| desktop | `/library/doodles` | 124 → 140 | 124 → 140 | 281 → 273 | 32 → 29 | 1,128 → 671 | 384 → 282 | -41% JS, -27% CSS |
| desktop | `/docs` | 156 → 148 | 156 → 148 | 759 → 465 | 97 → 76 | 1,165 → 1,019 | 330 → 270 | -39% task, -22% recalc |
| desktop | `/sponsor` | 136 → 136 | 136 → 136 | 294 → 243 | 49 → 40 | 642 → 634 | 74.0 → 74.4 | Chart: 203 → 143 ms; 64 → 42 reqs |
| mobile | `/` | 224 → 192 | 196 → 168 | 1,246 → 1,193 | 146 → 115 | 793 → 771 | 60.7 → 60.7 | -14% LCP, -21% recalc |
| mobile | `/library` | 192 → 220 | 256 → 260 | 1,982 → 1,925 | 383 → 365 | 1,189 → 1,001 | 384 → 282 | Shape: 273 → 122 ms (-55%) |
| mobile | `/library/doodles` | 224 → 208 | 224 → 224 | 1,061 → 1,000 | 182 → 161 | 1,128 → 671 | 384 → 282 | -41% JS, -12% recalc |
| mobile | `/docs` | 200 → 192 | 300 → 312 | 2,019 → 1,472 | 381 → 264 | 1,165 → 1,019 | 330 → 270 | -27% task, -31% recalc |
| mobile | `/sponsor` | 212 → 220 | 212 → 220 | 896 → 806 | 101 → 104 | 642 → 634 | 74.0 → 74.4 | Chart: 289 → 243 ms; 60 → 38 reqs |

## Visual parity and verification

- **Controlled pixel comparisons** across `/`, `/library`, `/library/doodles`, `/docs`, and `/sponsor` in both desktop (1440 × 900) and mobile (390 × 844 @ 2×), both light and dark themes (20 captures total, reduced motion, blocked external requests): **18 / 20 bit-for-bit exact PNG matches** against `origin/main` (all 16 captures of `/library`, `/library/doodles`, `/docs`, `/sponsor` plus both desktop light & dark `/`; the 2 mobile `/` captures differed solely on the live BridgeWalker character frame position inside the CTA pill).
- **Cache headers**: verified `/art/audience.svg?v=<artVersion>` returns `Cache-Control: public, max-age=31536000, immutable`.
- **Checks**: `npm run test:package`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run build:vinext`, and `npm run test:e2e` all pass with zero errors.

## Reproduction

Build `origin/main` and this branch in separate directories with `npm ci && npm run build && npm run build:vinext`, then run:

```sh
node scripts/bench-avatar-api.mjs --wasm
node packages/avatars/scripts/bench-engine.mjs <main-dir>/packages/avatars/dist packages/avatars/dist
npm run start:vinext -- --host 127.0.0.1 --port 4491 --strictPort
npm run start:vinext -- --host 127.0.0.1 --port 4492 --strictPort
```
