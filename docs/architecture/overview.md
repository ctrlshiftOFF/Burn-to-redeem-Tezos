# Architecture overview

## Stack

- **Front:** Next.js 16 (App Router), React 19, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito 25.2, Beacon Wallet (`@ecadlabs/beacon-*` 4.9)
- **Data:** objkt.com API v3 (GraphQL) for collections and tokens on **mainnet** (`data.objkt.com`); on **Shadownet**, Objkt hosts a parallel indexer (`data.shadownet.objkt.com`; Ghostnet is deprecated — see [External references](../resources/references.md)). Campaign config and credits from Factory views.
- **APIs:** Next.js Route Handlers in `src/app/api/`

## Main flows

- **Create:** Form on `/create` → collection/token selection (objkt), limits, metadata → **create_and_deposit** on Factory → share `/burn/[campaign_id]`. Draft UI: `/create/preview`.
- **Burn (real):** On `/burn/[campaign_id]` the user picks tokens, approves the Factory as FA2 operator and calls **factory.burn_batch(params)**.
- **Redeem:** **factory.redeem({ campaign_id, quantity })**; the Factory transfers the reward token from its custody to the user.
- **Home (`/`):** `CampaignInterface` without campaign — landing / attract mode (no simulation / localStorage scheme). Phone portrait uses the same guided shell as a campaign.

## Technical decisions

- **Global Tezos/wallet state:** React Context (`TezosProvider`) with Beacon singleton to avoid double init.
- **Collection/token data:** GraphQL client in `src/lib/objkt.ts` (mainnet and Shadownet Objkt endpoints via `src/lib/objkt-endpoint.ts`); API routes in `/api/created/*` and `/api/wallet/[address]/tokens`. When Objkt returns empty holder lists (e.g. indexing gaps), the app uses RPC fallback (`src/lib/fa2-rpc.ts`) on the burn page and wizard. See [External references](../resources/references.md).
- **Campaign source of truth:** Factory on-chain ([ADR-001](decisions.md#adr-001)). No app DB for campaigns or slugs.
- **UI shell:** `CampaignInterface`. Desktop and tablet landscape use `LcdTerminalLayout`. Phone portrait uses `MobileTerminalLayout` ([burn-redeem-structure.md](../reference/burn-redeem-structure.md), [mobile-strategy.md](../updates/mobile-strategy.md)).
- **Layout and routes:** Root layout with providers; shared chrome in `src/components/layout/`.
- **Images:** Next/Image with `unoptimized` for external URLs; fixed-height containers and `sizes` where `fill` is used.

## See also

- [Decisions](decisions.md) — ADRs
- [Contracts](contracts/README.md) — Factory spec, security, fees
- [Roadmap](roadmap/README.md) — Horizons A–D
- [Reference — Code structure](../reference/code-structure.md)

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
