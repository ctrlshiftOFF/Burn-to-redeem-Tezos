# Architecture

## Overview

The system is a **front-end + API** for the **Burn to Redeem** flow on the Tezos blockchain:

1. **Create campaign:** On `/create` (wizard) the user configures burn/reward (objkt.com collections/tokens), limits and metadata. Submits with **create_and_deposit** on the Factory (fee via `get_platform_fee`); after confirmation gets `campaign_id` and the link `/burn/[campaign_id]`. Option “Simulate” saves the scheme to localStorage and redirects to `/`.
2. **Burn/Redeem per campaign:** The **`/burn/[campaign_id]`** route loads campaign data from the Factory (`get_campaign`), lists burnable tokens (TzKT or RPC fallback) and credits (`get_redeem_credits`). Burn and redeem call the Factory (`burn_batch`, `redeem`).
3. **Home** (`/`): Simulation mode (localStorage) with real tokens and mock process; or Tezos context data.

The backend (API Routes) uses objkt.com and, when applicable, TzKT or RPC for tokens; on-chain redeem is done by the user’s wallet via the Factory.

## Stack

- **Front:** Next.js 14 (App Router), React 18, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito, Beacon Wallet (Beacon SDK)
- **Data:** objkt.com API v3 (GraphQL) for collections and tokens; localStorage for simulation scheme
- **APIs:** Next.js Route Handlers in `src/app/api/`

## Main flows

- **Create:** Form on `/create` → collection/token selection (objkt), limits, metadata → “Create Scheme” (on-chain when available) or “Simulate” (saves scheme and redirects to `/`).
- **Simulation:** Scheme in localStorage → Home shows real tokens (burn + reward), time window and limits; Burn button runs mock logic only (LCD messages).
- **Burn (real):** On `/burn/[campaign_id]` the user picks tokens accepted by the campaign, approves the Factory as FA2 operator and calls **factory.burn_batch({ campaign_id, burns })**.
- **Redeem:** On the same page, after burning, calls **factory.redeem(campaign_id)**; the Factory transfers the reward token from its custody to the user.

## Documentation in this section

| Document | Description |
|----------|-------------|
| [Documentation and roadmap consolidation](documentation-and-roadmap-consolidation.md) | Working doc: decisions, horizons, doc governance, leaderboard/read-DB, plans inventory (July 2026 audit) |
| [Overview](overview.md) | Stack, flows, technical decisions |
| [Shareable schemas and links](schemas-shareable-links.md) | How to generate a shareable link per schema; multiple burn/redeem pages |
| [UI ↔ Factory flow](flow-ui-factory.md) | Current UI state and flow with the Factory contract |
| [Contracts](contracts/README.md) | Factory specification, security, fees/donation, bigmaps |
| [Roadmap](roadmap/README.md) | Implementation phases (1–3), monetization options |

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
