# Code structure

## Project root (main app)

```
src/
├── app/
│   ├── api/                    # API Routes (see docs/reference/api-routes.md)
│   │   ├── created/
│   │   │   ├── contracts/     # GET ?creator= — collections created (objkt)
│   │   │   └── tokens/        # GET ?contract= — collection tokens (objkt)
│   │   └── wallet/
│   │       └── [address]/tokens/  # GET — tokens held by address (objkt)
│   ├── admin/
│   │   └── page.tsx           # Admin dashboard (/admin)
│   ├── burn/
│   │   └── [campaign_id]/
│   │       └── page.tsx       # /burn/[campaign_id] — Factory data, burn/redeem
│   ├── campaigns/
│   │   └── page.tsx           # Public index (Active, History) + creator tab (Yours)
│   ├── create/
│   │   ├── page.tsx           # Redirects /create -> /create/wizard
│   │   ├── wizard/            # Campaign creation wizard
│   │   └── preview/           # Draft campaign preview
│   ├── my-campaigns/
│   │   └── page.tsx           # Redirects → /campaigns
│   ├── layout.tsx             # Root layout, TezosProvider, metadata
│   ├── page.tsx               # Home (/) — CampaignInterface (landing)
│   └── globals.css
├── components/
│   ├── campaign-interface/    # Main burn/redeem UI (see burn-redeem-structure.md)
│   │   ├── campaign-interface.tsx
│   │   ├── index.ts
│   │   └── layouts/
│   │       ├── lcd-terminal/  # Panels, terminal modules, burn/ grid+carousel
│   │       │   └── burn/      # burn-selection-grid, burn-confirm-carousel, …
│   │       └── mobile-terminal/  # Guided mobile shell (A5): steps, chips, confirms
│   ├── layout/                # AppChrome (home link + title/wallet flanks), mobile-chrome-menu, chrome bar, loading, subpage toolbar
│   ├── admin/                 # Admin dashboard tabs and UI primitives
│   ├── forms/
│   │   └── shared-cards.tsx   # CollectionCard, TokenCard, SectionLoader (wizard)
│   ├── sections/              # Legacy / unused section components (optional cleanup)
│   └── ui/                    # Buttons, grid, effects, wallet
├── context/
│   └── tezos-context.tsx      # TezosProvider, useTezos; Taquito 25.2 default octez relays, clears stale papers.tech node
├── hooks/
│   ├── use-burn-redeem-state.ts  # State + boot/burn/redeem logic
│   └── use-layout-variant.ts     # desktop vs mobile breakpoint (A5)
└── lib/
    ├── api-protection.ts
    ├── beacon-wc-noise.ts     # Legacy WC noise helpers (unused by provider after WC config removal)
    ├── wallet-session.ts      # Tab-scoped connect/session flags for mobile return
    ├── glitch-utils.ts
    ├── campaign-lifecycle.ts
    ├── format-tez.ts
    ├── objkt.ts
    ├── objkt-endpoint.ts
    ├── factory.ts             # get_campaign, create_and_deposit, burn, redeem, …
    ├── fa2-rpc.ts
    ├── tezos-address.ts
    ├── explorer-url.ts
    ├── burn-redeem-types.ts
    ├── lcd-chrome.ts          # Shared LCD chrome tokens (incl. mobile side controls)
    ├── mobile-terminal-power-bridge.ts  # Registers power API for mobile chrome Power off
    └── redeem-math.ts
```

## Home page structure

Home is `CampaignInterface` without a campaign (landing/attract). Full description: **[Home page](home-page.md)**. Campaign burn/redeem UI: **[Burn-redeem structure](burn-redeem-structure.md)**. Phone portrait uses `layouts/mobile-terminal/` for both routes (layout done 2026-11-25; [mobile-strategy.md](../updates/mobile-strategy.md)).

## Conventions

- Components in `src/components`, with feature folders (`campaign-interface`, `admin`, `layout`) plus shared folders (`forms`, `ui`).
- Shared services and types in `src/lib`.
- Routes in `src/app` (App Router).
- Alias `@/` points to `src/` (tsconfig).
- Canonical creator route: `/campaigns` (not `/my-campaigns`).

## Other files at root

- `next.config.js`, `tailwind.config.js`, `tsconfig.json`, `postcss.config.js`
- `global.d.ts`
- `public/` — static assets

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
