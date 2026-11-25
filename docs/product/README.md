# Product — Features

Summary of product features: Home, Create, Burn by campaign, Creator campaigns, Wallet, and APIs.

## Summary

| Feature | Where | Description |
|---------|--------|-------------|
| **Landing (Home)** | `/` | `CampaignInterface` attract / landing — no on-chain campaign |
| **Burn by campaign** | `/burn/[campaign_id]` | Factory data, burnable tokens (Objkt/TzKT or RPC), `burn_batch` and `redeem({ campaign_id, quantity })` |
| **Create campaign** | `/create` | Wizard: `create_and_deposit` on Factory (fee via `get_platform_fee`); draft preview at `/create/preview` ([status](../updates/campaign-wizard-preview.md): polish in progress; E2E open) |
| **Creator campaigns** | `/campaigns` | List and manage creator campaigns; `/my-campaigns` redirects here |
| **Admin** | `/admin` | Platform fee, wallets, recover, campaign overview |
| **Wallet** | Context + UI | Beacon Wallet |
| **APIs** | `src/app/api/` | Contracts/tokens (objkt), tokens by address (objkt/TzKT; RPC fallback) |

Simulation / localStorage “scheme” mode was **removed** ([ADR-006](../architecture/decisions.md#adr-006)).

## Home page (`/`)

- **Component:** `CampaignInterface` (no campaign prop).
- **Structure:** See [Home page structure](../reference/home-page.md).
- **Role:** Attract / landing LCD experience. Real burn/redeem is on `/burn/[campaign_id]`.
- **Layouts:** Desktop and tablet landscape use three LCD panels. Phone portrait uses `MobileTerminalLayout`, the same shell as a campaign. Details: [home-page.md](../reference/home-page.md) and [mobile-strategy.md](../updates/mobile-strategy.md). Device review and a mobile contract error are still open.

## Create page (`/create`)

- **Component:** Create Wizard (`/create/wizard`).
- Configures a campaign and submits to the Factory (`create_and_deposit`). Draft preview: `/create/preview`.

### Collections and tokens (objkt.com)

- **Burn:** Collections the user **created** or where they are **co-creator**. In collaborative collections, only tokens the user co-created appear.
- **Reward:** Collections where the user **holds tokens**; only tokens they own (to deposit as reward).
- “Open Objkt” collection is hidden. Fully burned tokens do not appear.

### Campaign fields

| Field | Meaning |
|-------|---------|
| **Amount per burn** | Tokens required per credit for each burn token (per-token map). |
| **Credits per redeem** | Credits needed for one redeem. |
| **Amount per reward** | Reward NFTs received **per redeem**. |
| **Total max** | Maximum **total** redeems (0 = unlimited). |
| **Max per address** | Maximum redeems **per wallet** (0 = unlimited). |
| **Metadata** | Name, description and image — shown on the campaign UI. |

### Submit

- **Create Scheme / Create campaign** — Requires wallet and factory; on-chain `create_and_deposit`; success shows `/burn/[campaign_id]`.

## Campaign page (`/burn/[campaign_id]`)

- Loads `get_campaign` + user balances + `get_redeem_credits`.
- Burn: selection grid → confirm carousel → `burn_batch`. On a phone the selection step is a full-width 3-column grid; the confirm carousel is unchanged.
- Redeem: `redeem` with quantity; fee once per tx (`sp.amount == campaign.redeem_fee`).
- Phone and desktop share this flow. The phone shell is `MobileTerminalLayout` (layout done 2026-11-25). A mobile-only `contract.non_existing_contract` error is still unexplained ([mobile-strategy.md](../updates/mobile-strategy.md) §2.5).

## Creator campaigns (`/campaigns`)

- Canonical creator dashboard ([ADR-005](../architecture/decisions.md#adr-005)).
- **Active:** live and scheduled campaigns.
- **History:** grace and closed campaigns. Opening one still loads the terminal.
- **Yours:** close / withdraw for the connected creator.

## Wallet and context

- `TezosProvider`: Tezos Toolkit, Beacon Wallet, connect/disconnect, `userAddress`.
- Used across home, create, burn, campaigns, and admin.

## On-chain flow (implemented)

- **Create** → Factory **create_and_deposit** → link `/burn/[campaign_id]`.
- **Burn/Redeem** on `/burn/[campaign_id]`: **factory.burn_batch** and **factory.redeem**.
- See [UI ↔ Factory flow](../architecture/flow-ui-factory.md).

## Still open

| Feature | Spec |
|---------|------|
| Public leaderboard | [leaderboard.md](../updates/leaderboard.md) — admin MVP is in the app; public scope is undecided |

On-chain slug URLs shipped ([campaign-name-slug.md](../updates/campaign-name-slug.md)). The mobile guided shell shipped 2026-11-25 ([mobile-strategy.md](../updates/mobile-strategy.md)); device review and the contract error are still open.

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
