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
│   │       └── page.tsx       # Page /burn/[campaign_id] (Factory data, burn/redeem)
│   ├── create/
│   │   ├── page.tsx           # Redirects /create -> /create/wizard
│   │   └── wizard/            # Campaign creation wizard
│   ├── my-campaigns/
│   │   └── page.tsx           # Creator campaigns page
│   ├── layout.tsx             # Root layout, TezosProvider, metadata
│   ├── page.tsx               # Home (/) — BurnRedeemInterface in Suspense
│   └── globals.css
├── components/
│   ├── campaign-interface/    # Main burn/redeem UI (see burn-redeem-structure.md)
│   │   ├── campaign-interface.tsx
│   │   ├── index.ts
│   │   └── layouts/
│   │       └── lcd-terminal/  # Panels, terminal parser, status/error helpers
│   ├── admin/                 # Admin dashboard tabs and UI primitives
│   ├── forms/
│   │   └── shared-cards.tsx        # CollectionCard, TokenCard, SectionLoader (used by wizard)
│   ├── sections/
│   │   ├── burn-section.tsx
│   │   └── redeem-section.tsx
│   └── ui/                    # Buttons, grid, effects, wallet
│       ├── energy-effect.tsx
│       ├── flame-animation.tsx
│       ├── lever-button.tsx
│       ├── media-image.tsx
│       ├── tokens-grid.tsx
│       ├── tx-confirm-dialog.tsx
│       └── wallet-connect-button.tsx
├── context/
│   └── tezos-context.tsx      # TezosProvider, useTezos, wallet, burnableTokens, redeemableTokens
├── hooks/
│   └── use-burn-redeem-state.ts  # State + boot/burn/redeem logic for burn-redeem
└── lib/
    ├── api-protection.ts      # API rate limiting + short cache helpers
    ├── glitch-utils.ts        # applyTextGlitch for LCD terminal aesthetic
    ├── campaign-lifecycle.ts  # Unified campaign lifecycle helpers
    ├── format-tez.ts          # TEZ/mutez conversion + formatting helpers
    ├── objkt.ts               # objkt.com GraphQL client (collections, tokens, creators, burn address)
    ├── objkt-endpoint.ts      # Objkt endpoint selector by network
    ├── factory.ts             # Factory helpers (get_campaign, get_platform_fee, create_and_deposit, burn, redeem)
    ├── fa2-rpc.ts             # RPC fallback for FA2 balances when Objkt returns no rows (e.g. gaps on testnet)
    ├── tezos-address.ts       # Tezos address validators
    └── explorer-url.ts        # Explorer URL builder from network
```

## Home page structure

The home is fully rendered by `BurnRedeemInterface`: scheme banner, simulation info (if any), and three panels (Control LCD + ON/OFF and Burn buttons, Burn selection, Redeem token). Full description: **[Home page](home-page.md)**.

## Conventions

- Components in `src/components`, with feature folders (`campaign-interface`, `admin`) plus shared folders (`forms`, `sections`, `ui`).
- Shared services and types in `src/lib`.
- Routes in `src/app` (App Router).
- Alias `@/` points to `src/` (tsconfig).

## Other files at root

- `next.config.js` (images: remotePatterns for placekitten, ipfs.io), `tailwind.config.js`, `tsconfig.json`, `postcss.config.js`
- `global.d.ts` (global types)
- `public/` — static assets (e.g. `toxic-img.jpg` for home background)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
