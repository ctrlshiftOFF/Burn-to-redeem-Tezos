# Factory contract — Security analysis

Security documentation for the **Burn-to-Redeem Factory** contract (`contracts/src/factory.py`). Includes strengths, identified risks and recommendations.

**References:** [Contract specification](factory-spec.md) · [Implementation](../../../contracts/src/factory.py) · [Pre-deploy audit 2026-07-20](factory-pre-deploy-audit-2026-07-20.md)

**Update (2026-07-20):** A full pre-deploy review found **open High/Medium issues** (redeem blocked after `end_time` while credits remain; `claim_expired` drains full balance without commitment reserve; `burn_batch` missing length cap). Treat §1 below as **historical tone** until those findings are fixed and this doc is rewritten. Prefer the [pre-deploy audit](factory-pre-deploy-audit-2026-07-20.md) as the current security gate.

---

## 1. Executive summary

**Superseded claim:** earlier text said there were “no known critical flaws.” That is **no longer accurate** — see [pre-deploy audit F-1–F-3](factory-pre-deploy-audit-2026-07-20.md).

Still accurate from this doc’s original strengths: campaign creation is **atomic** (`create_and_deposit`); exact fee (`WRONG_FEE_AMOUNT`); `recover_tez` / `recover_tokens` with `locked_tokens`; two-step `platform_wallet` transfer. Note: `burn_items` length ≤ 20 applies on **create** only today — not on `burn_batch` (audit F-3). Some design points remain to document (trust in FA2).

---

## 2. Strengths

### 2.1 Checks-effects-interactions

In `burn_batch` and `redeem`, storage is updated **before** any external call (`_fa2_transfer`). This reduces reentrancy risk and ensures that if the FA2 transfer fails, the whole transaction reverts consistently.

### 2.2 Underflow protection

Subtractions use `sp.as_nat` (e.g. redeem credits, `reward_balance`). Negative values are not possible; the operation fails explicitly on invalid subtraction.

### 2.3 Explicit authorization

- **withdraw:** only the campaign creator (`sp.sender == campaign.creator`).
- **set_platform_fee**, **propose_platform_wallet**, **set_community_wallet**, **set_redeem_fee_split**, **set_redeem_fee_default**, **set_redeem_min_fee_split**, **recover_tez**, **recover_tokens:** only `platform_wallet`.
- **accept_platform_wallet:** only the `pending_platform_wallet` address.
- There is no generic “admin” beyond what is defined in storage.

### 2.4 Self-burn blocked

The `burn_batch` entrypoint prevents the contract itself from being the `from_` in a burn (`SELF_BURN_FORBIDDEN`), avoiding cycles or misuse.

### 2.5 Time window and campaign closed

- Consistent validation of `start_time` and `end_time` in `burn_batch` and `redeem`.
- Campaigns with `ended_at` set reject `burn_batch`, `redeem` and new `withdraw`.

### 2.6 Idempotent closure

Only one of `withdraw` or `claim_expired` can succeed per campaign: the first sets `ended_at`; the second fails with `CAMPAIGN_ALREADY_CLOSED`.

### 2.7 Grace period (claim_expired)

`claim_expired` is allowed only when `end_time` exists and `sp.now >= end_time + GRACE_PERIOD` (3 days), so third parties cannot close the campaign early.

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

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
