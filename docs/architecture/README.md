# Architecture

## Overview

The system is a **front-end + API** for the **Burn to Redeem** flow on the Tezos blockchain:

1. **Create campaign:** On `/create` (wizard) the user configures burn/reward (objkt.com collections/tokens), limits and metadata. Submits with **create_and_deposit** on the Factory (fee via `get_platform_fee`); after confirmation gets `campaign_id` and the link `/burn/[campaign_id]`. Draft preview: `/create/preview`.
2. **Burn/Redeem per campaign:** The **`/burn/[campaign_id]`** route loads campaign data from the Factory (`get_campaign`), lists burnable tokens (Objkt/TzKT or RPC fallback) and credits (`get_redeem_credits`). Burn and redeem call the Factory (`burn_batch`, `redeem`).
3. **Home** (`/`): Landing / attract mode via `CampaignInterface` without a campaign (simulation mode removed — ADR-006). Phone portrait uses the same guided shell as a campaign.
4. **Creator dashboard:** `/campaigns` (canonical); `/my-campaigns` redirects.

The backend (API Routes) uses objkt.com and, when applicable, TzKT or RPC for tokens; on-chain burn/redeem is done by the user’s wallet via the Factory. Source of truth is on-chain ([ADR-001](decisions.md#adr-001)).

## Stack

- **Front:** Next.js 16 (App Router), React 19, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito 25.2, Beacon Wallet (`@ecadlabs/beacon-*` 4.9)
- **Data:** objkt.com API v3 (GraphQL) for collections and tokens; campaign state from Factory views
- **APIs:** Next.js Route Handlers in `src/app/api/`

## Main flows

- **Create:** Form on `/create` → collection/token selection (objkt), limits, metadata → **create_and_deposit** on Factory → share `/burn/[campaign_id]`.
- **Burn (real):** On `/burn/[campaign_id]` the user picks tokens accepted by the campaign, approves the Factory as FA2 operator and calls **factory.burn_batch({ campaign_id, burns })**.
- **Redeem:** On the same page, after burning, calls **factory.redeem({ campaign_id, quantity })**; the Factory transfers the reward token from its custody to the user.

## Documentation in this section

| Document | Description |
|----------|-------------|
| [Decisions](decisions.md) | Architecture decision records (ADRs) — current status |
| [Overview](overview.md) | Stack, flows, technical decisions |
| [Shareable schemas and links](schemas-shareable-links.md) | Shareable links; DB option rejected for this project |
| [UI ↔ Factory flow](flow-ui-factory.md) | Current UI state and flow with the Factory contract |
| [Contracts](contracts/README.md) | Factory specification, security, fees/donation, bigmaps, [external review 2026-12-05](contracts/factory-external-review-2026-12-05.md) and [comparison](contracts/factory-external-review-2026-12-05-comparison.md) |
| [Roadmap](roadmap/README.md) | Horizons A–D (Supabase Phase 2–3 rejected) |
| [v1 production scope](../updates/v1-production-scope.md) | First release scope; build order B4 → A5 → A3 |
| [Documentation and roadmap consolidation](documentation-and-roadmap-consolidation.md) | **Historical** (closed 2026-07-28): rationale behind the ADRs, horizons, leaderboard analysis, and doc governance model above |

---

*Burn-to-Redeem Tezos documentation · 2026-12-13*
