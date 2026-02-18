# Code structure

## Project root (main app)

```
src/
├── app/
│   ├── api/                    # API Routes (see doc/reference/api-routes.md)
│   │   ├── created/
│   │   │   ├── contracts/     # GET ?creator= — collections created (objkt)
│   │   │   └── tokens/        # GET ?contract= — collection tokens (objkt)
│   │   ├── redeem/            # POST — FA2 transfer from creator to user
│   │   └── wallet/
│   │       └── [address]/tokens/  # GET — tokens held by address (objkt)
│   ├── burn/
│   │   └── [campaign_id]/
│   │       └── page.tsx       # Page /burn/[campaign_id] (Factory data, burn/redeem)
│   ├── create/
│   │   └── (wizard)           # Page /create (form → create_and_deposit or simulation)
│   ├── layout.tsx             # Root layout, TezosProvider, metadata
│   ├── page.tsx               # Home (/) — BurnRedeemInterface in Suspense
│   └── globals.css
├── components/
│   ├── burn-redeem/               # Burn-redeem feature (see doc/reference/burn-redeem-structure.md)
│   │   ├── burn-redeem-interface.tsx
│   │   ├── control-panel.tsx
│   │   ├── burn-panel.tsx
│   │   ├── redeem-panel.tsx
│   │   ├── lcd-display-panel.tsx
│   │   ├── cables-svg.tsx
│   │   ├── burn-redeem-background.tsx
│   │   └── typewriter-text.tsx
│   ├── burn-redeem-interface.tsx  # Re-export from burn-redeem/
│   ├── burn-redeem-interface-old.tsx  # Original preserved backup
│   ├── forms/
│   │   └── create-scheme-form.tsx  # Form /create (collections/tokens via objkt, simulation)
│   ├── sections/
│   │   ├── burn-section.tsx
│   │   └── redeem-section.tsx
│   ├── three-d/               # 3D scenes and models (lever, etc.)
│   │   ├── background-elements.tsx
│   │   ├── glb-model-example.tsx
│   │   ├── lever-model.tsx
│   │   └── lever-scene.tsx
│   └── ui/                    # Buttons, grid, effects, wallet
│       ├── energy-effect.tsx
│       ├── flame-animation.tsx
│       ├── lever-button.tsx
│       ├── tokens-grid.tsx
│       └── wallet-connect-button.tsx
├── context/
│   └── tezos-context.tsx      # TezosProvider, useTezos, wallet, burnableTokens, redeemableTokens
├── hooks/
│   └── use-burn-redeem-state.ts  # State + boot/burn/redeem logic for burn-redeem
└── lib/
    ├── burn-redeem-types.ts   # CampaignProps and related types
    ├── glitch-utils.ts        # applyTextGlitch for LCD terminal aesthetic
    ├── objkt.ts               # objkt.com GraphQL client (collections, tokens, creators, burn address)
    ├── objkt-endpoint.ts      # Objkt endpoint/config
    ├── simulation-scheme.ts   # SimulationScheme type, save/get/clear in localStorage
    ├── factory.ts             # Factory helpers (get_campaign, get_platform_fee, create_and_deposit, burn, redeem)
    ├── tzkt.ts                # TzKT API (balances, etc.); fallback when empty
    └── fa2-rpc.ts             # RPC fallback for FA2 balances (e.g. Shadownet when TzKT returns [])
```

## Home page structure

The home is fully rendered by `BurnRedeemInterface`: scheme banner, simulation info (if any), and three panels (Control LCD + ON/OFF and Burn buttons, Burn selection, Redeem token). Full description: **[Home page](home-page.md)**.

## Conventions

- Components in `src/components`, with subfolders by type (forms, sections, ui, three-d).
- Shared services and types in `src/lib`.
- Routes in `src/app` (App Router).
- Alias `@/` points to `src/` (tsconfig).

## Other files at root

- `next.config.js` (images: remotePatterns for placekitten, ipfs.io), `tailwind.config.js`, `tsconfig.json`, `postcss.config.js`
- `global.d.ts` (global types)
- `public/` — static assets (e.g. `toxic-img.jpg` for home background)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
