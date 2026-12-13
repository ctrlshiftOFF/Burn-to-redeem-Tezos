# Factory contract — Security analysis

Security documentation for the **Burn-to-Redeem Factory** contract (`contracts/src/factory.py`). Includes strengths, identified risks and recommendations.

**References:** [Contract specification](factory-spec.md) · [Implementation](../../../contracts/src/factory.py) · [Pre-deploy audit 2026-07-20](factory-pre-deploy-audit-2026-07-20.md)

**Update (2026-07-20):** Pre-deploy review findings remain tracked in [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md). **Product decision (same day):** natural `end_time` forfeits redeem; creator `withdraw` starts storage `grace_period` for credit holders, then `claim_expired` may take leftovers. **F-2 fixed:** withdraw commitment uses `floor(credits_outstanding / credits_per_redeem) × reward_amount`. **F-3 fixed:** `max_create_burn_items` / `max_burn_batch_items` (admin-settable 1–20) bound both create recipe and `burn_batch` list length. **F-4 fixed:** `claim_expired` emits `ExpiredClaimed`. **F-5 fixed:** create rejects duplicate `token_id` in `burn_items` (`DUPLICATE_TOKEN_ID`). **F-6 (grace):** outer duplicate constant removed; `grace_period` is storage with `set_grace_period` / `get_grace_period` (1–14 days).

**Update (2026-07-22):** **RA-1 Strict** (partial) + **RA-2** duplicate `token_id` reject. Material hygiene H-1/H-3/H-4 done; cosmetic H-2/H-5…H-8 deferred — [hygiene backlog](factory-hygiene-optimization-backlog-2026-07-20.md).

**Update (2026-07-28):** **AR-1 Fixed** — redeem-slot gate on pending+new credits vs `per_address_max` / `total_max`. **AR-2 Fixed** — `burn_batch` requires `floor((outstanding+new)/credits_per_redeem) × reward_amount <= reward_balance` so irreversible burns cannot mint unbacked credits. **AR-3/AR-4/AR-5 accepted for v1** — withdraw without mandatory time window when `end_time` is none; natural-end grace is creator-only; fee recipients (`platform_wallet`, `community_wallet`, `campaign.creator`) must accept tez — [rigorous audit](factory-audit-2026-07-22.md).

**Update (2026-12-13):** External review of Factory `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` recorded as received — [review](factory-external-review-2026-12-05.md) (Jack, [jtez.xyz](https://jtez.xyz/)). Comparison with AR-3/AR-4/AR-5, D-20, and this page: [comparison](factory-external-review-2026-12-05-comparison.md). No decision on this page was changed.

---

## 1. Executive summary

Campaign creation is **atomic** (`create_and_deposit`); exact fee (`WRONG_FEE_AMOUNT`); `recover_tez` / `recover_tokens` with `locked_tokens`; two-step `platform_wallet` transfer. Closure rules: see §2.5–§2.7 and [factory-spec §3.4](factory-spec.md). Burn list lengths are capped by storage (`max_create_burn_items` on create, `max_burn_batch_items` on `burn_batch`); hard ceiling `MAX_BURN_ITEMS_HARD_CAP = 20`. Create and `burn_batch` `burn_items` must have unique `token_id`s (`DUPLICATE_TOKEN_ID` / `DUPLICATE_TOKEN_ID_IN_BATCH`). `per_address_max` / `total_max` are redeem caps; `burn_batch` rejects burns whose pending+new credits would exceed those redeem-slot budgets (AR-1). Full redeem units implied by outstanding credits must also fit in `reward_balance` (AR-2).

---

## 2. Strengths

### 2.1 Checks-effects-interactions

In `burn_batch` and `redeem`, storage is updated **before** any external call (`_fa2_transfer`). This reduces reentrancy risk and ensures that if the FA2 transfer fails, the whole transaction reverts consistently.

### 2.2 Underflow protection

Subtractions use `sp.as_nat` (e.g. redeem credits, `reward_balance`). Negative values are not possible; the operation fails explicitly on invalid subtraction.

### 2.3 Explicit authorization

- **withdraw:** only the campaign creator (`sp.sender == campaign.creator`).
- **set_platform_fee**, **set_max_create_burn_items**, **set_max_burn_batch_items**, **propose_platform_wallet**, **set_community_wallet**, **set_redeem_fee_split**, **set_redeem_fee_default**, **set_redeem_min_fee_split**, **recover_tez**, **recover_tokens:** only `platform_wallet`.
- **accept_platform_wallet:** only the `pending_platform_wallet` address.
- There is no generic “admin” beyond what is defined in storage.

### 2.4 Self-burn blocked

The `burn_batch` entrypoint prevents the contract itself from being the `from_` in a burn (`SELF_BURN_FORBIDDEN`), avoiding cycles or misuse.

### 2.5 Time window and campaign closed

- Open campaigns: `start_time` / `end_time` on `burn_batch` and `redeem`. Past `end_time` → redeem blocked (credits forfeit by design).
- `ended_at` set: `burn_batch` and further `withdraw` rejected; `redeem` allowed only while `credits_outstanding > 0` and `sp.now < ended_at + grace_period`.

### 2.6 Closure paths

- **Creator `withdraw`:** sets `ended_at`, keeps committed balance for credit holders: `floor(credits_outstanding / credits_per_redeem) × reward_amount`.
- **`claim_expired`:** after `grace_period` from natural `end_time` **or** from creator `ended_at`, sends remaining `reward_balance` to `community_wallet`. Double claim fails with `NO_BALANCE` once emptied. Emits `ExpiredClaimed` (`campaign_id`, `amount`, `claimer`) for explorers/indexers.
- Double `withdraw` fails with `CAMPAIGN_ALREADY_CLOSED`.

### 2.7 Grace period

Storage `grace_period` (default 3 days / 259200s; admin `set_grace_period` in 1–14 days). Same value for:

1. Natural end: creator may `withdraw` before `end_time + grace`; else `claim_expired`.
2. Creator close: users may `redeem` until `ended_at + grace`; else `claim_expired` takes leftovers.

Changing `grace_period` applies **immediately** to open campaigns (global, not snapshotted per campaign).

---

## 3. Risks and recommendations

### 3.1 Insufficient deposit — **Resolved**

**Previous issue:** Creator could deposit less than `reward_amount`, leaving the campaign with no possible redeems but burns still accumulating credits.

**Current state:** In `create_and_deposit` there is validation `reward_deposit >= params.reward_amount` with error `INSUFFICIENT_REWARD_DEPOSIT`. Creation is atomic: if it fails, the creator pays no fee and deposits no tokens.

### 3.2 Excess tez in `create_and_deposit` — **Resolved**

**Previous issue:** The contract required `sp.amount >= platform_fee` and sent only `platform_fee` to `platform_wallet`. Any extra tez stayed stuck in the contract.

**Current state:** The contract now requires **exact amount** (`assert sp.amount == platform_fee, "WRONG_FEE_AMOUNT"`). Any other value is rejected. The **`recover_tez`** entrypoint (admin-only) allows withdrawing any tez that might be stuck (e.g. from direct on-chain calls).

### 3.3 Trust in FA2 contracts — **Informational**

**Context:** The factory calls `transfer` on addresses defined in campaign params (`burn_token_contract`, `reward_token_contract`). If one is malicious (e.g. callback to the factory), behaviour can be unpredictable. On Tezos this is less common than on EVM, but it remains a trust dependency.

**Recommendation:** Document that only known/verified FA2 contracts should be used; optionally maintain a whitelist in the factory or in documentation.

### 3.4 One pending campaign per address — **N/A**

**Current state:** Creation flow was replaced by atomic **`create_and_deposit`**. There is no `pending_campaigns`; the campaign is created only when the whole transaction succeeds. No risk of overwriting pending or losing fee on “second click”.

### 3.5 recover_tokens balance and lock guard — **Resolved**

**Previous note:** The entrypoint did not verify balance before transferring; the FA2 would fail with a generic error if insufficient.

**Current state:** The contract calls the target FA2's `get_balance(owner, token_id)` view before transferring. If the view is not supported, it fails with `BALANCE_VIEW_NOT_SUPPORTED`. It also enforces `locked_tokens` and fails with `AMOUNT_EXCEEDS_UNLOCKED_BALANCE` when trying to recover tokens committed to active campaigns. The target FA2 must implement this view (common pattern in many FA2 implementations).

### 3.6 Redeem fee recipients must accept tez — **Accepted (AR-5)**

**Context:** `redeem` pays fee shares with `sp.send` to `community_wallet`, `campaign.creator` (custom fee), and `platform_wallet`. If any recipient rejects tez, the whole redeem reverts.

**v1 policy:** those addresses must accept tez. Platform and community wallets are operator-managed. Creators use the app UI with a normal wallet. Creating a campaign via an explorer with a contract that rejects tez is unsupported; redeem failure is expected.

---

*Burn-to-Redeem Tezos documentation · 2026-07-28*
