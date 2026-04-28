# Architecture overview

## Stack

- **Front:** Next.js 14 (App Router), React 18, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito, Beacon Wallet (Beacon SDK)
- **Data:** objkt.com API v3 (GraphQL) for collections and tokens on **mainnet** (`data.objkt.com`); on **Shadownet**, Objkt hosts a parallel indexer (`data.shadownet.objkt.com`; Ghostnet is deprecated — see [External references](../resources/references.md)). localStorage for simulation scheme
- **APIs:** Next.js Route Handlers in `src/app/api/`

## Main flows

- **Create:** Form on `/create` → collection/token selection (objkt), limits, metadata → “Create Scheme” (on-chain) or “Simulate” (saves scheme and redirects to `/`).
- **Simulation:** Scheme in localStorage → Home shows real tokens (burn + reward), time window and limits; Burn button runs mock logic only.
- **Burn (real):** On `/burn/[campaign_id]` the user picks tokens, approves the Factory as FA2 operator and calls **factory.burn_batch(params)**.
- **Redeem:** **factory.redeem(campaign_id)**; the Factory transfers the reward token from its custody to the user.

## Technical decisions

- **Global Tezos/wallet state:** React Context (`TezosProvider`) with Beacon singleton to avoid double init.
- **Collection/token data:** GraphQL client in `src/lib/objkt.ts`; API routes in `/api/created/*` and `/api/wallet/[address]/tokens`. On Shadownet, when TzKT returns empty balance lists, the app uses RPC fallback (`src/lib/fa2-rpc.ts`, `src/lib/tzkt.ts`) to list held and burnable tokens on the burn page. Reward previews may query Objkt mainnet GraphQL unless wired to the Shadownet Objkt endpoint (see `src/lib/objkt-endpoint.ts` and [External references](../resources/references.md)).
- **Simulation:** Type `SimulationScheme` and helpers in `src/lib/simulation-scheme.ts`; read/write in localStorage; Home chooses between scheme tokens and context tokens.
- **Layout and routes:** Root layout with `dynamic = 'force-dynamic'`; API routes with `dynamic = 'force-dynamic'` where they use request/params.
- **Images:** Next/Image with `unoptimized` for external URLs; data URLs (scheme preview) use `<img>`; fixed-height containers and `sizes` where `fill` is used.

## See also

- [Contracts](contracts/README.md) — Factory spec, security, fees
- [Roadmap](roadmap/README.md) — Phases 1–3
- [Reference — Code structure](../reference/code-structure.md)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-28*
