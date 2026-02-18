# Factory contract — Specification

Specification of the **Burn-to-Redeem Factory** contract. Single reference for implementation and integration. Reflects the current state of the contract (`contracts/src/factory.py`).

**References:** [Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2) · [Security analysis](factory-security.md)

---

## 1. Operating model

The factory acts as **central custody** for reward tokens and **intermediary** for burning tokens.

- The **creator** deposits reward tokens into the factory to activate a campaign.
- The **user** calls `burn` on the factory; the factory pulls the token from the user, forwards it to the burn address and grants one redeem credit.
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
2. Creator calls **`create_and_deposit(params)`** in a single transaction, sending `sp.amount == platform_fee` (exact fee). Params include the full campaign schema and **`reward_deposit`** (amount of reward tokens to deposit).
3. The factory validates everything (params, fee, `reward_deposit >= reward_amount`), creates the campaign in `campaigns[next_campaign_id]`, sends the fee to `platform_wallet` and pulls reward tokens from the creator into its custody.

Creation is **atomic**: if any step fails (validation, FA2 transfer), the transaction reverts and the creator pays nothing. No “pending” state; the campaign appears in storage only when the call succeeds.

### 3.2 Burn

1. User approves the factory as **FA2 operator** for the token to burn (if not already).
2. User calls **`burn(campaign_id, token_id)`** on the factory.
3. The factory validates (campaign active, token accepted, reward available), grants **1 redeem credit** to the user, pulls the token and forwards it to `tz1burnburnburnburnburnburnburjAYjjX`.

### 3.3 Redeem

1. User calls **`redeem(campaign_id)`**.
2. The factory checks eligibility (see §4), debits 1 credit and `reward_amount` from the campaign balance, and transfers the reward token to the user.

### 3.4 Campaign closure

Three ways a campaign can end:

| Situation | What happens |
|-----------|---------------|
| **Time ends** | `end_time` has passed. GRACE_PERIOD (3 days) starts. Creator can call `withdraw` and choose destination of remaining tokens. If not, anyone can call `claim_expired` and tokens go to `community_wallet`. |
| **Creator closes** | Creator calls `withdraw` at any time (before or after `end_time`). Chooses one of 3 destination options. Campaign is marked closed. |
| **Tokens run out** | Last `redeem` zeros `reward_balance`. Campaign is automatically marked closed (`ended_at = sp.now`). No withdraw (balance is 0). |

---

## 4. Redeem eligibility

The user can call `redeem(campaign_id)` successfully if and only if:

1. The campaign **exists** and is **active** (within `start_time`–`end_time` if set).
2. `total_redeems < total_max` (if `total_max > 0`).
3. `redeems[campaign_id, sender] < per_address_max` (if `per_address_max > 0`).
4. `redeem_credits[campaign_id, sender] >= 1` (has burned at least one token).
5. `reward_balance >= reward_amount` (reward available).

All checked on-chain. No indexer required.

---

## 5. Storage (summary)

**Global:** `campaigns` (big_map), `next_campaign_id`, `redeem_credits`, `redeems`, `platform_fee`, `platform_wallet`, `community_wallet`.

**Campaign:** `creator`, `burn_token_contract`, `burn_token_ids` (max 5), `burn_amount`, `reward_token_contract`, `reward_token_id`, `reward_amount`, `reward_balance`, `start_time`, `end_time`, `total_max`, `per_address_max`, `total_redeems`, `ended_at`.

---

## 6. Entrypoints (summary)

| Entrypoint | Who | Description |
|------------|-----|-------------|
| `create_and_deposit(params)` | Creator | Atomic create + fee + reward deposit. `sp.amount == platform_fee`. |
| `burn(campaign_id, token_id)` | User | Burn one token; get 1 redeem credit. |
| `redeem(campaign_id)` | User | Spend 1 credit; receive reward. |
| `withdraw(campaign_id, mode)` | Creator | Close campaign; send remaining tokens (creator / community / burn). |
| `claim_expired(campaign_id)` | Anyone | After grace period, send remaining tokens to community_wallet. |
| `set_platform_fee`, `set_platform_wallet`, `set_community_wallet` | Admin | Configure fee and wallets. |
| `withdraw_excess_tez` | Admin | Withdraw any tez stuck in the contract. |

**View:** `get_platform_fee()`, `get_campaign(campaign_id)`, `get_redeem_credits(campaign_id, address)`.

For full parameter shapes and error codes, see `contracts/src/factory.py`.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
