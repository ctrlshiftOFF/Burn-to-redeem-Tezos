# UI ↔ Factory flow

This document describes the **current** UI state and the flow with the Burn-to-Redeem Factory contract (as implemented).

---

## 1. Current state (implemented)

### 1.1 Routes

| Route | Component | Data source |
|-------|-----------|-------------|
| `/` | `CampaignInterface` (no campaign) | Landing / attract mode |
| `/create` → `/create/wizard` | Create wizard | Form → Factory `create_and_deposit` (fee via `get_platform_fee`) |
| `/create/preview` | Preview draft | Wizard draft / preview props |
| **`/burn/[campaign_id]`** | `CampaignInterface` + campaign | **get_campaign** or **get_campaign_by_slug** (param may be numeric id or full slug); burnable tokens via Objkt/TzKT or **RPC fallback**; burn/redeem via Factory |
| `/campaigns` | Creator campaigns list | Factory / indexer reads for creator |
| `/my-campaigns` | Redirect | → `/campaigns` |
| `/admin` | Admin dashboard | Platform admin entrypoints |

### 1.2 Create (wizard)

- **Data collected:** burn collection/tokens, reward token (same FA2 contract allowed; burn tokens not selectable as reward), limits, dates, burn amounts, `credits_per_redeem`, reward_amount, reward_deposit, name/description/image.
- **Submit:** calls the **Factory** with `create_and_deposit(params)` and `amount = get_platform_fee()`; after confirmation, shows the link `/burn/[campaign_id]`.
- **Preview:** `/create/preview` for draft review (not a localStorage simulation of home).

### 1.3 CampaignInterface

- Canonical burn/redeem shell ([ADR-005](decisions.md#adr-005)).
- **Without** `campaign`: home landing / attract.
- **With** campaign (from `/burn/[campaign_id]`): desktop and tablet landscape use the three-panel LCD terminal — control, burn (grid + confirm carousel), redeem. Phone portrait uses `MobileTerminalLayout` for the same burn/redeem flow. Layout: [mobile-strategy.md](../updates/mobile-strategy.md).

### 1.4 Page `/burn/[campaign_id]`

- Loads the campaign via **get_campaign(campaign_id)** on the Factory.
- Burnable token list: Objkt/TzKT or **RPC fallback** when indexes return empty (e.g. Shadownet); filtered by campaign `burn_amount_by_token_id` keys (app may expose derived `burn_token_ids`).
- Credits: **get_redeem_credits({ campaign_id, address })**.
- **Burn:** `factory.burn_batch({ campaign_id, burns: [(token_id, amount), ...] })`.
- **Redeem:** `factory.redeem({ campaign_id, quantity })` with `quantity` between 1 and the on-chain max; send `sp.amount == campaign.redeem_fee` once per transaction.

### 1.5 TezosContext

- Exposes wallet, RPC, connect/disconnect. On `/burn/[campaign_id]` contract calls go through `src/lib/factory.ts`.

---

## 2. Flow aligned with the Factory

The deployed Factory contract has:

- **create_and_deposit(params)** — creates campaign and deposits rewards; new id is the value of `next_campaign_id` at tx time.
- **burn_batch(params)** — `params = { campaign_id, burns: [(token_id, amount), ...] }`; user must have approved the **factory** as operator of each token to burn.
- **redeem({ campaign_id, quantity })** — redeems `quantity × credits_per_redeem` credits; user must send `sp.amount == campaign.redeem_fee` once (fee does not scale with quantity).
- **get_campaign(campaign_id)** — view with full campaign data.
- **get_redeem_credits({ campaign_id, address })** — pending credits.
- **get_platform_fee()** — fee in mutez for `create_and_deposit`.

The flow:

1. **Create campaign** — User on `/create` fills the form → **create_and_deposit** → share **`/burn/[campaign_id]`**.
2. **Share** — Link is **`/burn/[campaign_id]`** today; on-chain slug later ([campaign-name-slug.md](../updates/campaign-name-slug.md)).
3. **Burn / Redeem** — Page loads **get_campaign**; burn panel = user tokens matching campaign rules; redeem panel = reward + credits via **get_redeem_credits**.

The **source of truth** is the chain (factory + campaign_id); the UI only reflects it and calls the right entrypoints.

---

## 3. UI summary

- **Route `/burn/[campaign_id]`:** load campaign; render `CampaignInterface` with campaign props.
- **Burn UI:** selection grid + confirm carousel under `layouts/lcd-terminal/burn/`. Phone selection is the 3-column full-width grid in `MobileTerminalLayout` ([mobile-strategy.md](../updates/mobile-strategy.md)).
- **Create form → Factory:** fee via **get_platform_fee**, then **create_and_deposit**.
- **Home (`/`):** landing only — real campaigns use **`/burn/[campaign_id]`**.

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
