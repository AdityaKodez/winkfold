# Winkfold

Drop-in animated, interactive, deterministic SVG avatars for React and the web — built as a modern replacement for `boring-avatars`.

```sh
npm install
npm run dev
```

## Library (`@winkfold/avatars`)

The npm workspace `@winkfold/avatars` ships 80 handcrafted SVGs across four styles (**Doodles**, **Blocks**, **Profiles**, **Bloom**) as a zero-dependency React & core JS library:

```tsx
import Avatar, { AvatarGroup, PALETTES } from "@winkfold/avatars";

<Avatar name="Maria Mitchell" variant="blocks" size={48} shape="circle" interactive />
```

- **Drop-in `boring-avatars` API:** `name`, `size`, `variant`, `colors`, `square`, `title`, plus `shape`, `motion`, `interactive`, and `reaction`.
- **Tree-shakeable subpaths:** `@winkfold/avatars/blocks`, `@winkfold/avatars/doodles`, `@winkfold/avatars/profiles`, `@winkfold/avatars/bloom`, and zero-React `@winkfold/avatars/core`.
- **Live SVG endpoint:** `GET /api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle` returns `image/svg+xml`.
- Read the interactive React docs at `/react`, or inspect the catalog at `/api/avatars`.

Before development and production builds, `scripts/prepare-art.mjs` compiles the SVGs, builds ESM + TypeScript declarations into `packages/avatars/dist`, copies raw art to `public/art`, and packs the full library into `public/downloads`.

```sh
npm run lint
npm run build
npm start
```
