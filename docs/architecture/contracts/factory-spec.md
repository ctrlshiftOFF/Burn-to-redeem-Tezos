# Factory contract — Specification

Specification of the **Burn-to-Redeem Factory** contract. Single reference for implementation and integration. Reflects the current state of the contract (`contracts/src/factory.py`).

**References:** [Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2) · [Security analysis](factory-security.md)

---

## 1. Operating model

The factory acts as **central custody** for reward tokens and **intermediary** for burning tokens.

- The **creator** deposits reward tokens into the factory to activate a campaign.
- The **user** calls `burn_batch` on the factory; the factory pulls tokens from the user (possibly multiple in one call), forwards them to the burn address and grants credits = `sum(amount_i / burn_amount_i)`.
- The **user** calls `redeem`; the factory transfers the reward token from its custody to the user.

Everything is on-chain. No dependency on an indexer, backend, or the creator’s private key after deposit.

---

## 2. Roles

| Role | Description |
|------|-------------|
| **Creator** | Creates the campaign, deposits reward tokens, sets parameters; may `withdraw` uncommitted rewards. |
| **User** | Burns tokens and redeems rewards. |
| **platform_wallet** | Privileged config + receives creation fee / platform redeem-fee share. |
| **community_wallet** | Receives community redeem-fee share and leftovers via `claim_expired` (or community-mode withdraw). |

---

## 3. Flows

### 3.1 Create campaign

1. Creator approves the factory as **FA2 operator** for the reward token (if not already).
2. Creator calls **`create_and_deposit(params)`** in a single transaction, sending `sp.amount == platform_fee` (exact fee). Params include: `burn_items: [(token_id, amount), ...]` (length ≤ `max_create_burn_items`, admin-configurable 1–20; each `token_id` unique or `DUPLICATE_TOKEN_ID`), `credits_per_redeem`, `redeem_fee` (mutez), `reward_deposit`, limits, dates. `redeem_fee` must be either `0` or `>= redeem_fee_default` (`REDEEM_FEE_BELOW_DEFAULT` otherwise). If `redeem_fee = 0`, the platform min is used and creator gets no split; if `redeem_fee > 0`, creator can receive a share of redeem fees.
3. The factory validates everything (params, fee, `reward_deposit >= reward_amount`), creates the campaign in `campaigns[next_campaign_id]`, sends the fee to `platform_wallet` and pulls reward tokens from the creator into its custody.

Creation is **atomic**: if any step fails (validation, FA2 transfer), the transaction reverts and the creator pays nothing. No “pending” state; the campaign appears in storage only when the call succeeds.

### 3.2 Burn

1. User approves the factory as **FA2 operator** for each token to burn (if not already).
2. User calls **`burn_batch(params)`** on the factory, where `params = { campaign_id, burn_items: [(token_id, amount), ...] }` (length ≤ `max_burn_batch_items`, admin-configurable 1–20; each `token_id` unique or `DUPLICATE_TOKEN_ID_IN_BATCH`).
3. The factory validates (campaign active, each token in campaign, unique `token_id`s in the batch, `amount >= burn_amount_by_token_id[token_id]`, at least one reward unit available), computes credits = `sum(floor(amount_i / burn_amount_i))`, then gates issuance: redeem-slot budgets when caps are set (`redeem_quantity_by_user + floor((pending + new) / credits_per_redeem) <= per_address_max` and the `total_max` analogue — AR-1), and reward backing `floor((credits_outstanding + new) / credits_per_redeem) × reward_amount <= reward_balance` (AR-2). It then grants credits and issues **two** FA2 `transfer`s: one batched pull (user → factory, all `txs`) and one batched forward (factory → `tz1burnburnburnburnburnburnburjAYjjX`).

`per_address_max` / `total_max` are **redeem** caps. `burn_batch` refuses burns that would imply more redeem slots than those caps allow, or more full redeem units than `reward_balance` can pay — including burn-before-redeem (AR-1 / AR-2).

### 3.3 Redeem

1. User calls **`redeem({ campaign_id, quantity })`**, sending the exact expected amount: if `campaign.redeem_fee == 0`, `sp.amount == redeem_fee_default`; if `campaign.redeem_fee > 0`, `sp.amount == (quantity × campaign.redeem_fee) + min(% × campaign.redeem_fee, redeem_fee_default)`.
2. The factory checks eligibility (see §4), debits `quantity × credits_per_redeem` credits and `quantity × reward_amount` from campaign balance, transfers reward tokens to the user, and distributes the redeem fee (community / creator / platform when `uses_custom_redeem_fee`; else community / platform).

> **As-shipped on the previous Factory (Model A).** Successor Model B is live on Shadownet: `F = 0` charges `redeem_fee_default`; `F > 0` charges `quantity × F` plus a one-time `%` surcharge of `F`. Current deployed pass (`KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR`) caps that surcharge to `min(% × F, redeem_fee_default)` and limits admin surcharge input to 25% — [redeem-fee-stacking-and-batch.md](../../updates/redeem-fee-stacking-and-batch.md) ([D-20](../decisions.md#d-ids)).

### 3.4 Campaign closure

Three ways a campaign can end:

| Situation | What happens |
|-----------|---------------|
| **Time ends** | `end_time` has passed. **Redeem stops** (outstanding credits are forfeit). Storage `grace_period` (default 3 days; admin-settable 1–14 days) starts for the **creator** to call `withdraw` and choose destination of remaining tokens. If not, anyone can call `claim_expired` and tokens go to `community_wallet`. |
| **Creator closes** | Creator calls `withdraw` (uncommitted tokens only). **Committed** balance kept in the contract is `floor(credits_outstanding / credits_per_redeem) × reward_amount` (full redeem units still owed; leftover credits do not lock tokens). Sets `ended_at = now` and **starts `grace_period` immediately**. Users with credits may `redeem` during that window. After that, `claim_expired` sends any leftover committed rewards to `community_wallet` (remaining credits forfeit). |
| **Tokens run out** | Last `redeem` zeros `reward_balance`. Campaign is automatically marked closed (`ended_at = sp.now`). No withdraw (balance is 0). |

```text
Creator withdraw
       │
       ▼
 ended_at = now  →  grace_period (default 3 days)
       │
  redeem OK for credit holders
       │
 after grace → claim_expired → leftover → community
```

```text
end_time passes (campaign still open)
       │
       ▼
 redeem blocked (credits forfeit)
       │
 creator has grace_period to withdraw
       │
 else → claim_expired → all remaining → community
```

The app uses the same split. `creator-grace` (label **Redeem window**) is creator close while `credits_outstanding > 0`, reward stock covers one redeem, and `now < ended_at + grace_period`: redeem stays on, burn stays off. After that window the status is `closed`. Natural end is `ended-grace` (label **Ended — creator cleanup**): redeem stays off (AR-4).

```text
Source: external review 2026-12-05 (Jack, jtez.xyz), finding F-02.
Prior decision: this section and AR-4. The contract already allowed redeem after creator withdraw.
This change: the app follows those windows. It does not reverse AR-4.
```

---

## 4. Redeem eligibility

The user can call `redeem({ campaign_id, quantity })` successfully if and only if:

1. `quantity` is in `[1, max_redeem_quantity]` (admin-configurable; hard ceiling `MAX_REDEEM_QUANTITY_HARD_CAP` = 20).
2. The campaign **exists** and is in a redeemable state:
   - **Open** (`ended_at` is none): within `start_time` / `end_time` if set. Past `end_time` → no redeem (credits forfeit).
   - **Closed by creator** (`ended_at` set): `credits_outstanding > 0` and `sp.now < ended_at + grace_period`.
3. `redeem_quantity_total + quantity <= total_max` (if `total_max > 0`).
4. `redeem_quantity_by_user[campaign_id, sender] + quantity <= per_address_max` (if `per_address_max > 0`).
5. `redeem_credits_by_user[campaign_id, sender] >= quantity × credits_per_redeem`.
6. `reward_balance >= quantity × reward_amount`.
7. `sp.amount` matches the exact fee formula (no under/overpayment): `redeem_fee_default` when campaign fee is `0`, otherwise `quantity × campaign.redeem_fee + min(% × campaign.redeem_fee, redeem_fee_default)`.

All checked on-chain. No indexer required.

---

## 5. Storage (summary)

**Global:** `campaigns` (big_map), `next_campaign_id`, `slug_index` (big_map string → nat), `redeem_credits_by_user`, `redeem_quantity_by_user`, `platform_fee`, `platform_wallet`, `community_wallet`, `redeem_fee_default`, `redeem_split_community/creator/platform_per_thousand`, `redeem_min_fee_community_per_thousand`, `max_create_burn_items`, `max_burn_batch_items`, `max_redeem_quantity`, `grace_period` (int seconds), `locked_tokens`, `pending_platform_wallet`. Wallets, fees, splits, and the initial grace/caps values are seeded at originate from `contracts/deploy/config.py` (admin may change tunable fields afterward; hard caps / grace bounds stay in the contract module).

**Campaign:** `creator`, `name`, `slug_base`, `slug` (`{slug_base}-id{campaign_id}`), `burn_token_contract`, `burn_amount_by_token_id` (map nat → nat; burnable token ids are the map keys — no separate `burn_token_ids` list), `credits_per_redeem`, `reward_token_contract`, `reward_token_id`, `reward_amount`, `reward_balance`, `start_time`, `end_time`, `total_max`, `per_address_max`, `redeem_quantity_total`, `ended_at`, `redeem_fee`, `uses_custom_redeem_fee`, `credits_outstanding`. Length of `burn_items` at create is bounded by `max_create_burn_items`.

---

## 6. Entrypoints (summary)

| Entrypoint | Who | Description |
|------------|-----|-------------|
| `create_and_deposit(params)` | Creator | Atomic create + fee + reward deposit. Params include `name`, `slug_base` (validated; contract builds `slug`), `burn_items` with unique `token_id`s (`DUPLICATE_TOKEN_ID`), and `redeem_fee` that must be `0` or `>= redeem_fee_default` (`REDEEM_FEE_BELOW_DEFAULT`). `sp.amount == platform_fee`. |
| `burn_batch(params)` | User | Burn tokens; params: `{ campaign_id, burn_items: [(token_id, amount), ...] }` (≤ `max_burn_batch_items`; unique `token_id`s or `DUPLICATE_TOKEN_ID_IN_BATCH`). Credits = `sum(amount_i / burn_amount_i)`. Rejects if pending+new credits would exceed `per_address_max` / `total_max` redeem slots (AR-1) or if outstanding redeem units would exceed `reward_balance` backing (AR-2). |
| `redeem({ campaign_id, quantity })` | User | Redeem rewards in batch (`quantity` up to 20). Must send exact amount per fee mode (`redeem_fee_default` when creator fee is `0`, else `quantity × creator_fee + capped surcharge`). |
| `withdraw(campaign_id, mode)` | Creator | Close campaign; send **uncommitted** tokens (creator / community / burn). Committed = `floor(credits_outstanding / credits_per_redeem) × reward_amount`. Starts post-close `grace_period` for credit holders. |
| `claim_expired(campaign_id)` | Anyone | After `grace_period` from natural `end_time` **or** from creator `ended_at`, send remaining tokens to `community_wallet`. |
| `set_platform_fee`, `propose_platform_wallet`, `accept_platform_wallet`, `set_community_wallet` | `platform_wallet` / pending | Configure fee and platform/community wallets (two-step `platform_wallet` transfer). |
| `set_max_create_burn_items`, `set_max_burn_batch_items` | `platform_wallet` | Configure create-recipe and burn-batch list caps (each 1–`MAX_BURN_ITEMS_HARD_CAP` = 20). |
| `set_max_redeem_quantity` | `platform_wallet` | Cap redeem quantity per call (1–`MAX_REDEEM_QUANTITY_HARD_CAP` = 20). |
| `set_grace_period` | `platform_wallet` | Global grace window in seconds (`GRACE_PERIOD_MIN` 1 day .. `GRACE_PERIOD_MAX` 14 days). Initial value from deploy config (usually 3 days). Applies immediately to open campaigns. |
| `set_redeem_fee_split`, `set_redeem_fee_default`, `set_redeem_min_fee_split` | `platform_wallet` | Configure redeem fee defaults and fee split policies. |
| `recover_tez` | `platform_wallet` | Withdraw any tez stuck in the contract. |
| `recover_tokens(params)` | `platform_wallet` | Recover FA2 tokens not locked by active campaigns. Params: `contract_address`, `token_id`, `amount`, `destination`. Requires target FA2 `get_balance` view. Errors include `BALANCE_VIEW_NOT_SUPPORTED`, `AMOUNT_EXCEEDS_UNLOCKED_BALANCE`. |

**Lifecycle events (`sp.emit`, visible on TzKT):** `CampaignCreated`, `TokensBurned`, `Redeemed`, `Withdrawn`, `ExpiredClaimed` (`campaign_id`, `amount`, `claimer`).

**Views:** `get_platform_fee()`, `get_max_create_burn_items()`, `get_max_burn_batch_items()`, `get_max_redeem_quantity()`, `get_grace_period()`, `get_campaign(campaign_id)`, `get_campaign_by_slug(slug)`, `get_campaign_id_by_slug(slug)`, `get_redeem_credits(params)` (params: `{ campaign_id, address }`), `get_next_campaign_id()`, `get_redeem_fee_split()`, `get_redeem_fee_default()`, `get_redeem_min_fee_split()`.

For full parameter shapes and error codes, see `contracts/src/factory.py`. Spec: [campaign-name-slug.md](../../updates/campaign-name-slug.md).

---

*Burn-to-Redeem Tezos documentation · 2026-08-02*
