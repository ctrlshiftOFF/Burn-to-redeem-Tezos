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
| **Creator** | Creates the campaign, deposits reward tokens, sets parameters (tokens to burn, limits, dates). |
| **User** | Burns tokens and redeems rewards. |

---

## 3. Flows

### 3.1 Create campaign

1. Creator approves the factory as **FA2 operator** for the reward token (if not already).
2. Creator calls **`create_and_deposit(params)`** in a single transaction, sending `sp.amount == platform_fee` (exact fee). Params include: `burn_items: [(token_id, amount), ...]` (max 20), `credits_per_redeem`, `redeem_fee` (mutez), `reward_deposit`, limits, dates. If `redeem_fee = 0`, the platform min is used and creator gets no split; if `redeem_fee > 0`, creator can receive a share of redeem fees.
3. The factory validates everything (params, fee, `reward_deposit >= reward_amount`), creates the campaign in `campaigns[next_campaign_id]`, sends the fee to `platform_wallet` and pulls reward tokens from the creator into its custody.

Creation is **atomic**: if any step fails (validation, FA2 transfer), the transaction reverts and the creator pays nothing. No “pending” state; the campaign appears in storage only when the call succeeds.

### 3.2 Burn

1. User approves the factory as **FA2 operator** for each token to burn (if not already).
2. User calls **`burn_batch(params)`** on the factory, where `params = { campaign_id, burn_items: [(token_id, amount), ...] }`.
3. The factory validates (campaign active, each token in campaign, `amount >= burn_amount_by_token_id[token_id]`, reward available), grants credits = `sum(floor(amount_i / burn_amount_i))` to the user, pulls the tokens and forwards them to `tz1burnburnburnburnburnburnburjAYjjX`.

### 3.3 Redeem

1. User calls **`redeem({ campaign_id, quantity })`**, sending `sp.amount == campaign.redeem_fee` (exact tez fee per call).
2. The factory checks eligibility (see §4), debits `quantity × credits_per_redeem` credits and `quantity × reward_amount` from campaign balance, transfers reward tokens to the user, and distributes the redeem fee (community / creator / platform when `uses_custom_redeem_fee`; else community / platform).

### 3.4 Campaign closure

Three ways a campaign can end:

| Situation | What happens |
|-----------|---------------|
| **Time ends** | `end_time` has passed. GRACE_PERIOD (3 days) starts. Creator can call `withdraw` and choose destination of remaining tokens. If not, anyone can call `claim_expired` and tokens go to `community_wallet`. |
| **Creator closes** | Creator calls `withdraw` at any time (before or after `end_time`). Chooses one of 3 destination options. Campaign is marked closed. |
| **Tokens run out** | Last `redeem` zeros `reward_balance`. Campaign is automatically marked closed (`ended_at = sp.now`). No withdraw (balance is 0). |

---

## 4. Redeem eligibility

The user can call `redeem({ campaign_id, quantity })` successfully if and only if:

1. `quantity` is in `[1, MAX_REDEEM_QUANTITY]` (`MAX_REDEEM_QUANTITY = 20`).
2. The campaign **exists** and is in redeemable state (time window checks, plus closed-campaign guard).
3. `redeem_quantity_total + quantity <= total_max` (if `total_max > 0`).
4. `redeem_quantity_by_user[campaign_id, sender] + quantity <= per_address_max` (if `per_address_max > 0`).
5. `redeem_credits_by_user[campaign_id, sender] >= quantity × credits_per_redeem`.
6. `reward_balance >= quantity × reward_amount`.
7. `sp.amount == campaign.redeem_fee` (exact fee, no under/overpayment).

All checked on-chain. No indexer required.

---

## 5. Storage (summary)

**Global:** `campaigns` (big_map), `next_campaign_id`, `slug_index` (big_map string → nat), `redeem_credits_by_user`, `redeem_quantity_by_user`, `platform_fee`, `platform_wallet`, `community_wallet`, `redeem_fee_default`, `redeem_split_community_per_thousand`, `redeem_split_creator_per_thousand`, `redeem_split_platform_per_thousand`, `redeem_min_fee_community_per_thousand`, `locked_tokens`, `pending_platform_wallet`.

**Campaign:** `creator`, `name`, `slug_base`, `slug` (`{slug_base}-id{campaign_id}`), `burn_token_contract`, `burn_token_ids` (max 20), `burn_amount_by_token_id` (map nat → nat), `credits_per_redeem`, `reward_token_contract`, `reward_token_id`, `reward_amount`, `reward_balance`, `start_time`, `end_time`, `total_max`, `per_address_max`, `redeem_quantity_total`, `ended_at`, `redeem_fee`, `uses_custom_redeem_fee`, `credits_outstanding`.

---

## 6. Entrypoints (summary)

| Entrypoint | Who | Description |
|------------|-----|-------------|
| `create_and_deposit(params)` | Creator | Atomic create + fee + reward deposit. Params include `name`, `slug_base` (validated; contract builds `slug`). `sp.amount == platform_fee`. |
| `burn_batch(params)` | User | Burn tokens; params: `{ campaign_id, burn_items: [(token_id, amount), ...] }`. Credits = `sum(amount_i / burn_amount_i)`. |
| `redeem({ campaign_id, quantity })` | User | Redeem rewards in batch (`quantity` up to 20). Must send exact `sp.amount == campaign.redeem_fee`. |
| `withdraw(campaign_id, mode)` | Creator | Close campaign; send remaining tokens (creator / community / burn). |
| `claim_expired(campaign_id)` | Anyone | After grace period, send remaining tokens to community_wallet. |
| `set_platform_fee`, `propose_platform_wallet`, `accept_platform_wallet`, `set_community_wallet` | `platform_wallet` / pending | Configure fee and platform/community wallets (two-step `platform_wallet` transfer). |
| `set_redeem_fee_split`, `set_redeem_fee_default`, `set_redeem_min_fee_split` | `platform_wallet` | Configure redeem fee defaults and fee split policies. |
| `recover_tez` | `platform_wallet` | Withdraw any tez stuck in the contract. |
| `recover_tokens(params)` | `platform_wallet` | Recover FA2 tokens not locked by active campaigns. Params: `contract_address`, `token_id`, `amount`, `destination`. Requires target FA2 `get_balance` view. Errors include `BALANCE_VIEW_NOT_SUPPORTED`, `AMOUNT_EXCEEDS_UNLOCKED_BALANCE`. |

**Views:** `get_platform_fee()`, `get_campaign(campaign_id)`, `get_campaign_by_slug(slug)`, `get_campaign_id_by_slug(slug)`, `get_redeem_credits(params)` (params: `{ campaign_id, address }`), `get_next_campaign_id()`, `get_redeem_fee_split()`, `get_redeem_fee_default()`, `get_redeem_min_fee_split()`.

For full parameter shapes and error codes, see `contracts/src/factory.py`. Spec: [campaign-name-slug.md](../../updates/campaign-name-slug.md).

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
