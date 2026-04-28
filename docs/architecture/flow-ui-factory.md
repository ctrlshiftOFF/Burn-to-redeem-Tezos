# UI ↔ Factory flow

This document describes the **current** UI state and the flow with the Burn-to-Redeem Factory contract (as implemented).

---

## 1. Current state (implemented)

### 1.1 Routes

| Route | Component | Data source |
|-------|-----------|-------------|
| `/` | BurnRedeemInterface | localStorage (simulation scheme) **or** Tezos context (mock) **or** example NFTs |
| `/create` | Wizard (Create) | Form → submit calls **Factory** `create_and_deposit` (fee via `get_platform_fee`); “Simulate” saves to localStorage and redirects to `/` |
| **`/burn/[campaign_id]`** | Campaign page | **get_campaign** on Factory; burnable tokens via TzKT or **RPC fallback** (e.g. Shadownet); burn/redeem via **factory.burn_batch** and **factory.redeem** |

### 1.2 Create (wizard)

- **Data collected:** burn collection/tokens, reward token (same FA2 contract allowed; burn tokens not selectable as reward), limits, dates, burn_amount, reward_amount, reward_deposit, name/description/image.
- **Submit:** calls the **Factory** with `create_and_deposit(params)` and `amount = get_platform_fee()`; after confirmation, shows the link `/burn/[campaign_id]`.
- **“Simulate Burn-to-Redeem page”:** builds a `SimulationScheme`, saves to localStorage and redirects to `/`.

### 1.3 BurnRedeemInterface (home)

- **Data source (priority order):**
  1. `getSimulationScheme()` (localStorage) → uses `scheme.burnTokens` and `scheme.rewardToken` for the panels.
  2. If no scheme: `burnableTokens` / `redeemableTokens` from context (mock).
  3. If neither: example NFTs (placekitten).
- On **home**, burn/redeem actions use the context (fixed/mock contract). The **real on-chain** flow is on **`/burn/[campaign_id]`**.

### 1.4 Page `/burn/[campaign_id]`

- Loads the campaign via **get_campaign(campaign_id)** on the Factory.
- Burnable token list: TzKT (balances by address) or **RPC fallback** when TzKT returns `[]` (e.g. Shadownet); filtered by campaign `burn_token_ids` and `burn_amount_by_token_id` (amount per token).
- Credits: **get_redeem_credits({ campaign_id, address })**.
- **Burn:** factory.burn_batch({ campaign_id, burns: [(token_id, amount), ...] }); **Redeem:** factory.redeem({ campaign_id, quantity }) with `quantity` between 1 and the on-chain max (20). Send `sp.amount == campaign.redeem_fee` once per transaction (fee does not scale with quantity).

### 1.5 TezosContext

- Exposes wallet, RPC, and (on home) `nftContractAddress`, `burnToken`, `redeemToken` for non-campaign mode. On `/burn/[campaign_id]` the calls are made directly to the Factory via `src/lib/factory.ts`.

---

## 2. Flow aligned with the Factory

The deployed Factory contract has:

- **create_and_deposit(params)** — creates campaign and deposits rewards; the new id is what was in `next_campaign_id` at tx time (after the tx it becomes `next_campaign_id - 1`).
- **burn_batch(params)** — `params = { campaign_id, burns: [(token_id, amount), ...] }`; the user must have approved the **factory** as operator of each token to burn.
- **redeem({ campaign_id, quantity })** — redeems `quantity × credits_per_redeem` credits in one call (up to the contract max batch size); user must send `sp.amount == campaign.redeem_fee` once (fee is per transaction, not per quantity).
- **get_campaign(campaign_id)** — view that returns all campaign data (burn_token_contract, burn_token_ids, burn_amount_by_token_id, reward_token_contract, reward_token_id, reward_amount, limits, redeem_fee, etc.).
- **get_redeem_credits({ campaign_id, address })** — pending credits for an address in a campaign.
- **get_platform_fee()** — fee in mutez for `create_and_deposit`.

The flow:

1. **Create campaign** — User on `/create` fills the form. The UI calls the **Factory** (not a per-campaign contract): read `get_platform_fee()`, show fee and network estimate; ensure the creator has approved the factory as operator for the reward token; call **create_and_deposit** with form params and `amount = get_platform_fee()`; after confirmation, get **campaign_id** (e.g. from `get_next_campaign_id()` before the tx; the new id is that value); show the link **`/burn/[campaign_id]`**.
2. **Share** — The shared link is **`/burn/[campaign_id]`**. Anyone who opens it goes to the right campaign.
3. **Burn / Redeem** — On **`/burn/[campaign_id]`**: page calls **get_campaign(campaign_id)** on the factory; if the campaign does not exist → 404; with campaign data, feed the **same** BurnRedeemInterface (or equivalent): burn panel = user’s tokens in `burn_token_contract` that are in `burn_token_ids`, with amounts from `burn_amount_by_token_id`; redeem panel = reward token + “you have X credits” (via **get_redeem_credits**). **Burn:** call **factory.burn_batch({ campaign_id, burns: [(token_id, amount), ...] })**. **Redeem:** call **factory.redeem({ campaign_id, quantity })** once (with `sp.amount == campaign.redeem_fee` when the fee is non-zero).

The **source of truth** is the chain (factory + campaign_id); the UI only reflects it and calls the right contract.

---

## 3. UI adjustments (summary)

- **Route `/burn/[campaign_id]`:** `src/app/burn/[campaign_id]/page.tsx`; get `campaign_id` from params; call **get_campaign(campaign_id)**; handle loading, 404, RPC error; render burn/redeem UI fed by that campaign.
- **Feed BurnRedeemInterface by campaign:** Optional prop e.g. `campaignData` (result of get_campaign). When present: burn list = user tokens in `campaignData.burn_token_contract` with token_id in `campaignData.burn_token_ids` and amounts from `burn_amount_by_token_id`; reward = campaign reward token; credits = **get_redeem_credits**; actions = **factory.burn_batch** and **factory.redeem({ campaign_id, quantity })**.
- **Create form → Factory:** Submit = read **get_platform_fee()**, build params (including **reward_deposit**), ensure factory approved as operator, call **create_and_deposit** with **amount = get_platform_fee()**, then redirect to **`/burn/[campaign_id]`**.
- **Home (`/`):** Can stay as simulation (localStorage) + fallback; real links are **`/burn/[campaign_id]`**.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
