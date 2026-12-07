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
- Read the interactive docs at `/docs`, or inspect the catalog at `/api/avatars`.

Before development and production builds, `scripts/prepare-art.mjs` compiles the SVGs, builds ESM + TypeScript declarations into `packages/avatars/dist`, copies raw art to `public/art`, and packs the full library into `public/downloads`.

```sh
npm run lint
npm run build
npm start
```

## Sponsor checkout

The form at `/sponsor/checkout/[placement]` sends buyers to Dodo’s hosted checkout.
The Title Sponsor product is a $49 USD one-time pass for 3 calendar months (no auto-renew), shown
in the home hero, `/docs` & `/library` headers (with tagline), and `/sponsor`. Doodles, Blocks,
Profiles, and Bloom each have a separate $9 USD monthly product shown in the 4-pack preview grid
near the top of `/library`, on a featured card (with tagline) and beside the heading in their pack
section, and in the `/docs` subpaths list.

1. Set the server environment variables from `.env.example`. The listed product IDs are
   for Dodo Live mode. For a test deployment, set `DODO_PAYMENTS_MODE=test` and use test
   product IDs, a test API key, and a test endpoint signing key. Set `SPONSOR_SITE_URL`
   to the origin hosting the form.
2. Use a fine-grained GitHub token scoped to the private `AdityaKodez/winkfold` repository
   with **Contents** set to **Read and write**. The webhook writes `bookings.json` (and any
   unmatched payment records under `reconciliation/`) on the `sponsor-bookings` branch.
3. Enable the **Winkfold sponsor bookings** endpoint in Dodo once
   `https://winkfold.vercel.app/api/dodo-webhook` is deployed with its signing key.
   Subscribe to `payment.succeeded`, `subscription.active`, `subscription.renewed`,
   `subscription.on_hold`, `subscription.past_due`, `subscription.cancelled`,
   `subscription.expired`, and `subscription.failed`.

Open placements are never locked while someone is on Dodo’s hosted checkout — the first confirmed
payment wins. Once Dodo confirms the payment or subscription, the webhook updates `bookings.json` on
the `sponsor-bookings` branch and revalidates `/`, `/docs`, `/library`, `/sponsor`, and
`/sponsor/checkout/[placement]` so the sponsor’s name, tagline, link, and uploaded logo (served via
`/api/sponsor-logo/[file]`) appear live automatically. If two buyers complete checkout for the same
placement simultaneously, the webhook keeps the winning booking, automatically cancels any colliding
subscription and refunds the colliding payment via Dodo’s API, and records the outcome under
`reconciliation/`. Title Sponsor passes expire automatically after 3 calendar months; pack
subscriptions track `paidThroughAt` and transition through a 7-day grace period on
`subscription.on_hold` / `subscription.past_due`, recovering automatically on
`subscription.active` / `subscription.renewed` or expiring once the grace window passes, and end
immediately on verified `subscription.cancelled` / `subscription.expired`. To override an entry
(for example, to swap in a custom SVG logo) or hide a booking ID, update `lib/title-sponsor.ts`.
Review one-time refunds in Dodo before reopening a Title Sponsor spot.
