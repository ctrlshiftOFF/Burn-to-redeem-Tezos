# Burn-to-Redeem Factory — Audit Report

> **Contract:** `contracts/src/factory.py`
> **Language:** SmartPy (Python)
> **Blockchain:** Tezos
> **Audited by:** Antigravity AI Audit — 2026-02-20

---

## Summary

| Severity | Count |
|----------|-------|
| 🔴 Critical | 2 |
| 🟠 High | 3 |
| 🟡 Medium | 5 |
| 🔵 Low / Informational | 6 |

---

## 🔴 Critical Findings

---

### [C-1] `withdraw_stuck_tokens` can drain active campaign rewards

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L735-L763)
**Lines:** 735–763

**Description:**
The admin-only `withdraw_stuck_tokens` entrypoint allows the platform admin to withdraw any FA2 token held by the contract to any destination. It has **no check** to validate whether the token being withdrawn belongs to an active campaign's `reward_balance`.

A malicious or compromised admin can call this with the reward token address and drain every ongoing campaign's deposited rewards, paying out nothing to users when they go to redeem.

```python
# No check: is this token part of any active campaign?
self._fa2_transfer(
    sp.record(
        contract_address=params.contract_address,
        from_=sp.self_address,
        to_=params.destination,  # arbitrary destination
        token_id=params.token_id,
        amount=params.amount,    # can be the full reward_balance
    )
)
```

**Impact:** Total loss of user-deposited reward funds. Complete loss of trust in the platform.

**Recommendation:**
Add a cross-check: compute the total `reward_balance` locked by all active campaigns for the given `(contract_address, token_id)` and assert `balance - locked_balance >= params.amount`. This requires iterating campaigns (costly) or maintaining a separate `locked_tokens` map updated on deposit/withdraw. The simplest mitigation is to **remove this entrypoint entirely** or protect it with a time-lock and multi-sig.

---

### [C-2] Fee split rounding can leave tez trapped in the contract after every redeem

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L478-L498)
**Lines:** 478–498

**Description:**
The redeem fee is split via `sp.split_tokens`, which performs integer floor division. The remainder is computed as:
```python
remainder = fee - (to_community + to_creator + to_platform)
```
This remainder is only sent when `to_platform + remainder > 0`. However, if the sum of the three parts happens to be exactly `fee` (no remainder), and `to_platform == 0`, nothing is sent to the platform but the remainder branch is skipped. More critically, the check `sp.amount >= campaign.redeem_fee` (line 451) allows users to **overpay**, and there is no mechanism to refund excess tez. Additionally, `sp.balance` includes real fees paid previously, so `withdraw_excess_tez` is the only escape valve — but it sends everything to `platform_wallet`, meaning **neither overpays nor rounding dust go to community or creator**.

This is not catastrophic but compounds with C-1 and represents an economic leakage path.

**Impact:** Tez permanently locked in contract or silently redirected to platform on each redeem.

**Recommendation:**
1. Change `assert sp.amount >= campaign.redeem_fee` to `assert sp.amount == campaign.redeem_fee` (exact fee only).
2. Route the `remainder` explicitly: `sp.send(self.data.platform_wallet, remainder)` in a dedicated line to make the accounting explicit and auditable.

---

## 🟠 High Findings

---

### [H-1] `burn_batch` does NOT check if the campaign is still active (time window / no-reward) before granting credits — user credits become stranded

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L284-L391)
**Lines:** 328–331

**Description:**
`burn_batch` checks `reward_balance >= reward_amount` (line 329–331) **before granting credits**, which is correct. However, the check uses the *campaign struct from storage* which is a **snapshot** read, not the current in-storage state. More importantly:

- `burn_batch` does **not** check `ended_at` in the same way `redeem` does: it does check `ended_at` (line 309–313), but it does **not** check `total_redeems < total_max`. A user could burn tokens and earn credits **after `total_max` has already been reached through redeems**, meaning their tokens are permanently burned with no way to ever redeem their credits.

The campaign remains open (no `ended_at` set) even when `total_max` is hit, because auto-close only triggers when `reward_balance == 0`. So burn is still permitted while redeem is already blocked.

**Impact:** Users permanently lose tokens and earn irrecoverable credits.

**Recommendation:**
Add to `burn_batch`:
```python
if campaign.total_max > 0:
    assert campaign.total_redeems < campaign.total_max, "TOTAL_MAX_REACHED"
```

---

### [H-2] `redeem` does not check `ended_at` — a manually-closed campaign can still be redeemed

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L396-L499)
**Lines:** 419–449

**Description:**
The `redeem` entrypoint checks `start_time`, `end_time`, `total_max`, `per_address_max`, `credits`, and `reward_balance` — but it does **not** check `campaign.ended_at`. The `withdraw` entrypoint sets `ended_at` and `reward_balance = 0`, so since `reward_balance == 0` will trip `REWARD_EXHAUSTED`, the impact is mitigated in most paths.

However, if a campaign is withdrawn while there is still `reward_balance > 0` due to a bug (or if the interaction ordering allows a race), a redeem could succeed after a withdraw, causing a double-spend on reward tokens. Additionally, it is inconsistent with the documented lifecycle and the `burn_batch` check.

**Impact:** Potential for unexpected post-close redemptions; logic divergence from documented spec.

**Recommendation:**
Add to `redeem` (analogous to `burn_batch` lines 309–313):
```python
match campaign.ended_at:
    case Some(_):
        assert False, "CAMPAIGN_CLOSED"
    case None:
        pass
```

---

### [H-3] `burn_token_ids` list built with `sp.cons` reverses insertion order; lookup map is correct but the list in storage is inverted

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L232-L237)
**Lines:** 232–237

**Description:**
```python
burn_token_ids = sp.cast([], sp.list[sp.nat])
for item in params.burn_tokens:
    burn_amount_by_token_id[sp.fst(item)] = sp.snd(item)
    burn_token_ids = sp.cons(sp.fst(item), burn_token_ids)  # PREPENDS
```

`sp.cons` prepends to a list. After the loop, `burn_token_ids` is in **reverse order** relative to `params.burn_tokens`. The `burn_amount_by_token_id` map is correct (maps are unordered), but if the `burn_token_ids` field is used by off-chain indexers or on-chain views to enumerate which tokens are burnable, they'll see them in reverse order. More critically, any future on-chain code that iterates `burn_token_ids` and relies on index-position alignment with another structure would be broken.

If input has **duplicate token IDs**, the map silently overwrites the earlier amount with the later one, while the list contains duplicates — creating an inconsistency between the list and the map.

**Impact:** Off-chain UX bugs; potential on-chain data inconsistency with duplicate token IDs.

**Recommendation:**
1. Use `burn_token_ids.push(sp.fst(item))` instead of `sp.cons` to preserve order (if the SmartPy version supports it on lists), or reverse afterwards.
2. Add a duplicate-ID check: `assert not burn_amount_by_token_id.contains(sp.fst(item)), "DUPLICATE_TOKEN_ID"`.

---

## 🟡 Medium Findings

---

### [M-1] No global admin ownership transfer: `platform_wallet` change is instant and irreversible in one step

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L642-L651)
**Lines:** 642–651

**Description:**
`set_platform_wallet` immediately replaces `platform_wallet` with `new_wallet`. If the new wallet address is wrong (typo, wrong key), admin access is **permanently lost** with no recovery mechanism. There is no two-step ownership transfer (propose → accept) nor a time-lock.

**Impact:** Permanent loss of admin access due to human error.

**Recommendation:**
Implement a two-step transfer: the current admin calls `propose_admin(new_address)`, and the new address must call `accept_admin()` to confirm. This is an industry-standard pattern.

---

### [M-2] `redeem_fee == 0` after creator sets `redeem_fee_min = 0` silently skips all fee logic — no tez refund if `sp.amount > 0`

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L451-L498)
**Lines:** 451, 479

**Description:**
When `campaign.redeem_fee == 0` (possible when admin sets `redeem_fee_min = 0`), the check `assert sp.amount >= sp.mutez(0)` is always true, meaning users can send any amount of tez. The entire sent amount is stuck in the contract (there is no explicit refund). Only `withdraw_excess_tez` (admin-only) can recover it.

**Impact:** Users can accidentally lose tez. No UX warning; users sending tez to a "free" redeem lose it silently.

**Recommendation:**
When `campaign.redeem_fee == 0`, assert `sp.amount == sp.mutez(0)` to prevent accidental tez loss.

---

### [M-3] `claim_expired` is only available for campaigns with `end_time`; open-ended campaigns with depleted rewards have no recovery path for unused credits

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L572-L622)
**Lines:** 601–605

**Description:**
`claim_expired` fails with `NO_END_TIME_DEFINED` for campaigns without `end_time`. An open-ended campaign can auto-close when `reward_balance` hits 0, but does so via `redeem`, not `withdraw`. After auto-close, users who still have `redeem_credits` for that campaign have irrecoverable credits — there is no mechanism to refund their burned tokens (which are on the burn address).

Also, `withdraw` requires `ended_at == None`, so after auto-close the creator also can't withdraw (nothing to withdraw). The credits are orphaned.

**Impact:** Stranded user credits with no recourse. Minor protocol promise violation (users burned tokens for nothing if they were too slow).

**Recommendation:**
Document explicitly that credits are non-refundable after campaign closure. Consider adding a view `get_redeems` or exposing `redeems` big-map for off-chain queries. Optionally, add an explicit "orphan credits" warning in `burn_batch` if `reward_balance - reward_amount < credits_per_redeem`.

---

### [M-4] `withdraw` allows creator to close a campaign during active time window — users with earned credits are silently cut off

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L504-L566)
**Lines:** 504–566

**Description:**
The docstring says "Early close: creator encerra a campanha antes do end_time" is allowed. This is a design choice, but there is **no time delay or warning mechanism** for users who have already burned tokens and hold `redeem_credits` but haven't called `redeem` yet. The creator can immediately close, taking all remaining `reward_balance`, leaving those users with credits but no rewards to claim.

**Impact:** Creator can rug-pull users who burned tokens but haven't redeemed yet.

**Recommendation:**
Consider a mandatory notice period (e.g., 24-hour delay) before the creator can withdraw the remaining balance. At minimum, document this behavior prominently for users, or add a `pending_credits` view so users can act quickly.

---

### [M-5] `reward_deposit` can be greater than `reward_amount * n` (not a multiple), leaving permanently unclaimable tokens in the contract

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L216-L218)
**Lines:** 216–218

**Description:**
The validation only checks `reward_deposit >= reward_amount` but not `reward_deposit % reward_amount == 0`. For example, a creator deposits 10 tokens with `reward_amount = 3` — after 3 redeems (9 tokens out), `reward_balance = 1`, which is less than `reward_amount`, so no more redeems are possible. The remaining 1 token is stuck until the creator calls `withdraw`.

This is technically recoverable (creator calls `withdraw`), and the tokens are not lost, but it creates a confusing UX and contradicts the campaign's stated reward commitment.

**Impact:** Unclaimed remainder tokens; UX confusion; potential creator oversight leading to locked funds.

**Recommendation:**
Either require `reward_deposit % reward_amount == 0`, or document clearly that the creator is responsible for the remainder and must call `withdraw`.

---

## 🔵 Low / Informational Findings

---

### [L-1] Hardcoded burn address appears in two different places

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py)
**Lines:** 29, 362, 547

**Description:**
`tz1burnburnburnburnburnburnburjAYjjX` is hardcoded three times: once as a module-level constant (line 29), again as an inline string in `burn_batch` (line 362), and again in `withdraw` mode 2 (line 547). The module-level `BURN_ADDRESS` constant is never used inside the module (the module defines its own `GRACE_PERIOD` but not `BURN_ADDRESS`). If the address ever needs updating, the inline copies must be found manually.

**Recommendation:**
Define `BURN_ADDRESS` once inside the `factory_module` scope and reference it everywhere. Remove the module-level duplicate.

---

### [L-2] `set_redeem_fee_split` validates sum == 1000 but `set_redeem_platform_only_split` only validates `<= 1000`

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L703-L713)
**Lines:** 710

**Description:**
For the "no-creator-split" path, only `community_per_thousand <= 1000` is checked. A value of 0 means 100% goes to platform — which may be intentional — but there's no floor validation. Inconsistency with the creator-split path which validates an exact sum.

**Recommendation:**
Add `assert community_per_thousand > 0, "ZERO_COMMUNITY_SHARE"` if a zero share is not intended. Document the valid range explicitly.

---

### [L-3] No event/logging emission for key state transitions

**Description:**
SmartPy supports emitting events (`sp.emit`) for off-chain indexing. There are no events for campaign creation, burns, redeems, or withdrawals. This makes off-chain indexing dependent on scraping operation history, which is fragile and expensive.

**Recommendation:**
Add `sp.emit` calls for `CampaignCreated`, `TokensBurned`, `Redeemed`, `CampaignClosed`, and `Withdrawn`. This is a DeFi best practice and greatly improves transparency and indexer support.

---

### [L-4] `assert params.redeem_fee >= sp.mutez(0)` is a tautology — `mutez` is always non-negative

**File:** [factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/src/factory.py#L220)
**Line:** 220

**Description:**
`mutez` in Tezos/SmartPy is an unsigned type. `>= 0` is always true and adds no validation.

**Recommendation:**
Remove this assertion to avoid misleading readers into thinking there's meaningful validation here.

---

### [L-5] Campaign ID counter (`next_campaign_id`) is not overflow-protected, though in practice `nat` is unbounded in Michelson

**Description:**
A cosmetic note: `sp.nat` in Michelson is arbitrarily large, so overflow is not a real concern. The code is safe here.

**Recommendation:**
No action needed; this is informational.

---

### [L-6] Tests use `TEST_REDEEM_FEE_MIN = sp.mutez(0)` which means most redeem paths with fees are under-tested

**File:** [tests/test_factory.py](file:///c:/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts/tests/test_factory.py#L46)
**Line:** 46

**Description:**
With a zero redeem fee min as default, the majority of tests never exercise the tez-transfer and fee-split paths in `redeem`. The fee split logic (lines 479–498) has minimal test coverage. The rounding edge cases (remainders, 1-mutez fee, etc.) are not tested.

**Recommendation:**
Add parametric tests with `redeem_fee_min` set to values like `sp.mutez(1)`, `sp.tez(1)`, and boundary values (e.g., `sp.mutez(3)` with a split that doesn't divide evenly) to cover all rounding combinations.

---

## Risk Matrix

```mermaid
quadrantChart
    title Risk Matrix (Impact vs Likelihood)
    x-axis Low Likelihood --> High Likelihood
    y-axis Low Impact --> High Impact
    quadrant-1 Critical — Prioritize
    quadrant-2 High Risk
    quadrant-3 Monitor
    quadrant-4 Medium Risk
    C-1 withdraw_stuck_tokens drains rewards: [0.6, 0.95]
    C-2 Fee rounding traps tez: [0.85, 0.55]
    H-1 burn after total_max reached: [0.75, 0.75]
    H-2 No ended_at check in redeem: [0.35, 0.65]
    H-3 Reversed burn_token_ids list: [0.80, 0.45]
    M-1 No two-step admin transfer: [0.40, 0.70]
    M-4 Creator rug-pull via early withdraw: [0.50, 0.60]
```

---

## Recommended Fix Priority

| # | Finding | Priority |
|---|---------|----------|
| C-1 | `withdraw_stuck_tokens` can drain campaign rewards | 🔴 Fix before mainnet |
| C-2 | Fee rounding traps tez + no exact-fee check | 🔴 Fix before mainnet |
| H-1 | `burn_batch` allows burns after `total_max` reached | 🟠 Fix before mainnet |
| H-2 | `redeem` missing `ended_at` check | 🟠 Fix before mainnet |
| M-1 | No two-step admin ownership transfer | 🟡 Fix before mainnet |
| M-4 | Creator can rug-pull pending credits | 🟡 Document / mitigate |
| H-3 | Token ID list stored reversed + duplicate bug | 🟡 Fix in next iteration |
| M-2 | Free redeem accepts arbitrary tez silently | 🟡 Fix before mainnet |
| M-3 | No credit recovery path after auto-close | 🔵 Document |
| M-5 | Non-multiple deposit leaves locked remainder | 🔵 Document or fix |
| L-1 | Hardcoded burn address duplicated | 🔵 Refactor |
| L-3 | No on-chain event emission | 🔵 Add before mainnet |
| L-6 | Fee-path under-tested | 🔵 Add tests |
