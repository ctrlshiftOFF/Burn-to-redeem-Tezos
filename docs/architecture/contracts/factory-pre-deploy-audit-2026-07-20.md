# Factory pre-deploy audit — 2026-07-20

**Status:** Closed for Shadownet ship gate — **F-1/F-2/F-3/F-4/F-5 fixed**; **originated 2026-07-28** as `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (includes later AR-1/AR-2 burn gates). Mainnet still requires [D-14](../decisions.md#d-ids) / third-party audit as applicable.  

**Subject:** `contracts/src/factory.py` (current tree; **not yet deployed** with ADR-007 ABI)  
**Scope:** Code quality (comments, naming, CEI), correctness vs intended product rules, test coverage gaps, documentation drift  
**Related:** [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), [ADR-007](../decisions.md#adr-007), [D-14](../decisions.md#d-ids), historical [audit_reportv2.md](../../../contracts/audit/audit_reportv2.md)  
**Auditor note:** Point-in-time review of the undeployed source. Does not replace a third-party mainnet audit.

**Companion (hygiene / gas / DRY):** [factory-hygiene-optimization-backlog-2026-07-20.md](factory-hygiene-optimization-backlog-2026-07-20.md) — material H-1/H-3/H-4/H-9 + RA-1/RA-2/RA-3 fixed; cosmetic H-2/H-5…H-8 deferred; **not** part of this correctness gate unless the team promotes an item.

---

## 0. Product decision (2026-07-20) — F-1 closure policy

| Path | Redeem after? | Leftover tokens |
|------|---------------|-----------------|
| **Natural `end_time`** | No — credits forfeit immediately | Creator has storage `grace_period` to `withdraw`; else `claim_expired` → community |
| **Creator `withdraw`** | Yes — only during `ended_at + grace_period` | After that window, `claim_expired` → community (credits forfeit) |

Implemented in `redeem` / `claim_expired` / docs §3.4. Original F-1 “Option A” (redeem forever after `end_time`) was **rejected**.

---

## 1. Executive summary

The Factory source is **well structured and well commented**: module-level design notes, consistent ADR-007 nomenclature, checks-effects-interactions on the main money paths, exact tez fees, `locked_tokens` for recover, and two-step `platform_wallet` transfer.

Core burn → redeem while a campaign is **in its open time window** looks solid and is covered by tests (including redeem-after-withdraw commitment, and **`credits_per_redeem > 1`** withdraw reservation).

**Do not treat the contract as production-ready for mainnet** until remaining open findings below are fixed or product-accepted in writing. Closure policy (F-1) is decided: natural `end_time` forfeits redeem; creator close starts grace then `claim_expired`.

**F-3–F-5 closed:** create/`burn_batch` caps; `ExpiredClaimed`; unique `token_id` on create (`DUPLICATE_TOKEN_ID`). Remaining: documentation that overstates security posture (D-1), and Shadownet redeploy of this ABI.

| Area | Verdict |
|------|---------|
| Comments / annotations / naming | Good — ready for human audit reading |
| Burn / redeem in open window | Solid |
| Withdraw commitment (`credits_per_redeem`) | **Fixed** (F-2) |
| Closure, grace period, outstanding credits | F-1 policy coded; natural-end forfeit intentional |
| Gas bound on `burn_batch` | **Fixed** (F-3) — `max_burn_batch_items` + hard ceiling 20 |
| Docs vs code | Spec + security updated for F-1/F-2/F-3 |

---

## 2. Method

Reviewed:

| Artifact | Role |
|----------|------|
| `contracts/src/factory.py` | Full source (types, entrypoints, views, helpers) |
| `contracts/tests/test_factory.py` | Coverage vs claimed behaviours (esp. withdraw, claim_expired, redeem after close) |
| `docs/architecture/contracts/factory-spec.md` | Intended operating model |
| `docs/architecture/contracts/factory-security.md` | Stated security posture |
| `docs/architecture/contracts/README.md` | Index + redeploy status |
| `docs/architecture/decisions.md` (ADR-007, D-14) | Naming + audit gate |
| `contracts/audit/audit_reportv2.md` | Historical findings (2026-02-26) — **not** treated as current ABI truth |

Out of scope for this pass: Michelson size / gas benchmarks on real nodes, formal verification, FA2 whitelist policy implementation, app/`src/lib/factory.ts` ABI wiring (assumed to target this source).

---

## 3. What looks good

### 3.1 Documentation inside the contract

- **File header** explains custody model, burn intermediary role, redeem fee-once-per-call, roles (`platform_wallet` vs `community_wallet` vs `campaign.creator`), and the three closure paths.
- **Class docstring** lists storage fields with purpose.
- **Entrypoints** have English docstrings stating who may call, preconditions, and modes (`withdraw` destinations).
- **Inline structure** uses Checks / Effects / Interactions markers on create, burn, redeem, withdraw, claim_expired.
- **FA2 types** document Objkt/TZIP-12 layout (`to_`, `token_id`, `amount`) vs alphabetical SmartPy default — important for interoperability.

### 3.2 Naming (ADR-007)

Consistent with the ADR:

- Privileged role: `platform_wallet`, `pending_platform_wallet`, `propose_platform_wallet` / `accept_platform_wallet`, errors `NOT_PLATFORM_WALLET` / `NO_PENDING_*` / `NOT_PENDING_*`.
- Maps: `redeem_credits_by_user`, `redeem_quantity_by_user`.
- Counters: `redeem_quantity_total`, `credits_outstanding`, `uses_custom_redeem_fee`.
- Batch params: `burn_items` on create and burn.
- Withdraw modes: `WITHDRAW_TO_CREATOR` / `WITHDRAW_TO_COMMUNITY` / `WITHDRAW_TO_BURN`, error `INVALID_WITHDRAW_MODE`.

### 3.3 Engineering practices

| Practice | Where |
|----------|--------|
| Checks-effects-interactions | `burn_batch`, `redeem`, `withdraw`, `claim_expired`, create deposit path |
| Exact tez amounts | `WRONG_FEE_AMOUNT`, `INCORRECT_REDEEM_FEE` |
| Underflow hygiene | `sp.as_nat` on credit/balance/locked reductions |
| Atomic create | `create_and_deposit` — no pending campaign state |
| Deposit integrity | `INSUFFICIENT_REWARD_DEPOSIT`, `DEPOSIT_NOT_MULTIPLE_OF_REWARD` |
| Self-burn guard | `SELF_BURN_FORBIDDEN` |
| Locked inventory | `locked_tokens` updated on create / redeem / withdraw / claim; `recover_tokens` respects unlocked only |
| Fee split remainder | Custom fee path sends remainder to platform |
| Slug validation | Length, charset, no leading/trailing `-`, no `--`, no `-id` suffix |
| Batch redeem bound | `MAX_REDEEM_QUANTITY = 20` |

### 3.4 Withdraw + outstanding credits

`withdraw` computes:

```text
redeemable_qty = floor(credits_outstanding / credits_per_redeem)
committed = redeemable_qty * reward_amount
available_to_withdraw = reward_balance - committed
```

Leaves `reward_balance = committed`, sets `ended_at`, transfers only `available_to_withdraw`.

Covered by `test_redeem_blocked_after_withdraw` (`credits_per_redeem = 1`) and `test_withdraw_commitment_uses_credits_per_redeem` / `test_withdraw_not_overlocked_when_credits_per_redeem_gt_1` (`credits_per_redeem = 2`, including leftover credits).

---

## 4. Findings — contract

Severity guide: **High** = user funds/credits can be lost or protocol invariant broken under realistic use; **Medium** = incorrect economics / DoS / audit regression under plausible params; **Low** = hygiene / observability; **Info** = style.

### F-1 — High — After `end_time`, credits cannot be redeemed; `claim_expired` can drain reserved rewards

**Status (2026-07-20):** **Accepted product policy + code for creator-close path.**  
Natural `end_time` → redeem blocked (forfeit) is intentional. Creator `withdraw` now starts the same `GRACE_PERIOD` for redeem; afterwards `claim_expired` may take leftover committed balance. See §0.

**Original finding (kept for history)**

- `redeem` (time window):

```624:628:contracts/src/factory.py
            match campaign.end_time:
                case Some(end):
                    assert sp.now < end, "CAMPAIGN_ENDED"
                case None:
                    pass
```

- `claim_expired` effects (no commitment reservation):

```840:862:contracts/src/factory.py
            # --- Effects ---
            balance = campaign.reward_balance
            campaign.reward_balance = sp.nat(0)
            campaign.ended_at = sp.Some(sp.now)
            ...
            self._fa2_transfer(
                ...
                to_=self.data.community_wallet,
                ...
                amount=balance,
            )
```

**Contrast:** `withdraw` explicitly keeps `committed = credits_outstanding * reward_amount` in the contract.

**Scenario**

1. Campaign has `end_time`.  
2. User burns before end → credits outstanding, tokens locked in `reward_balance`.  
3. Clock passes `end_time` → any `redeem` fails with `CAMPAIGN_ENDED`.  
4. After `end_time + GRACE_PERIOD`, anyone calls `claim_expired` → **all** remaining reward tokens go to `community_wallet`.  
5. User still shows credits on-chain but cannot redeem; inventory is gone.

**Tests:** `test_claim_expired` moves full deposit with **no prior burns**. There is **no** test for claim_expired with `credits_outstanding > 0`.

**Recommendation (pick one product policy, then implement consistently)**

| Option | Behaviour |
|--------|-----------|
| **A (preferred)** | After `end_time`, allow `redeem` while `credits_outstanding > 0` and `reward_balance` covers the claim (same closed-campaign guard as post-withdraw). Make `claim_expired` withdraw **only uncommitted** balance (same formula as `withdraw`, including `credits_per_redeem` fix in F-2). |
| **B** | Document “use it or lose it”: forbid burn near end / warn in UI; still fix `claim_expired` so it cannot steal committed inventory if any credits remain (or force creator withdraw path only). |

Leaving A/B undecided with the current code is the worst combination (cannot redeem + claim drains).

---

### F-2 — Medium — Commitment formula ignores `credits_per_redeem`

**Status (2026-07-20):** **Fixed.** `withdraw` now reserves:

```text
redeemable_qty = floor(credits_outstanding / credits_per_redeem)
committed = redeemable_qty * reward_amount
```

Leftover credits that do not form a full redeem unit do not lock tokens. Tests: `test_withdraw_commitment_uses_credits_per_redeem`, `test_withdraw_not_overlocked_when_credits_per_redeem_gt_1`.

**Original finding (kept for history)**

**Code (`withdraw`) before fix:**

```text
committed = credits_outstanding * reward_amount
```

**Why it mattered**

- If `credits_per_redeem > 1`, old formula **over-locked** (creator may hit `CREDITS_EXCEED_BALANCE` or leave excess stuck relative to true redeemable qty).  
- Leftover credits that do not form a full redeem unit should **not** lock a full `reward_amount` each.

**Tests (before fix):** Suite used only `credits_per_redeem=sp.nat(1)` — no coverage for `> 1`.

---

### F-3 — Medium — `burn_batch` has no max list length (audit v2 regression) — **FIXED**

**Audit v2 (2026-02-26)** claimed M-1 resolved via a hard limit of 20 on burn batch length.

**Fix (2026-07-20):** Storage fields `max_create_burn_items` and `max_burn_batch_items` (default 20). Entrypoints `set_max_create_burn_items` / `set_max_burn_batch_items` (platform_wallet only; range 1–`MAX_BURN_ITEMS_HARD_CAP`). Asserts on create (`CREATE_BURN_ITEMS_TOO_MANY`) and `burn_batch` (`BURN_BATCH_ITEMS_TOO_MANY`). Admin Settings + wizard/burn UI read the views.

---

### F-4 — Low — `claim_expired` emits no event — **Fixed (2026-07-20)**

Lifecycle emits exist for `CampaignCreated`, `TokensBurned`, `Redeemed`, `Withdrawn`. `claim_expired` had none — harder for indexers / B4-style TzKT analytics to attribute community claims.

**Fix:** `claim_expired` now emits `ExpiredClaimed` with `campaign_id`, `amount`, `claimer` after the FA2 transfer to `community_wallet`.

---

### F-5 — Low — Duplicate `token_id` in `create_and_deposit` `burn_items`

Building the map overwrites duplicate keys; `burn_token_ids` can still list duplicates. Last write wins for amounts; list length / UI may disagree.

**Fix (2026-07-20):** While building the map, assert `not (token_id in burn_amount_by_token_id)` → fail with `DUPLICATE_TOKEN_ID`. Covered in `test_create_and_deposit_validations`.
---

### F-6 — Info — Minor hygiene

| Item | Note |
|------|------|
| `GRACE_PERIOD` duplicate | **Fixed:** outer constant removed; storage `grace_period` (int seconds) + `set_grace_period` / `get_grace_period` (default 259200; bounds 86400–1209600). |
| Magic `20` on create | **Fixed earlier:** create uses `max_create_burn_items`; hard ceiling remains `MAX_BURN_ITEMS_HARD_CAP`. |
| Nested `if` for withdraw modes | Readable enough; could use clearer branching — optional. |

---

## 5. Findings — documentation

### D-1 — `factory-security.md` overstates safety and misstates redeem-after-close

**§1 Executive summary:** “no known critical flaws” — outdated relative to F-1.

**§2.5:** Claims campaigns with `ended_at` set reject `redeem`.  
**Code:** After `ended_at`, redeem is **allowed** if `credits_outstanding > 0` (and other checks pass) — see closed-campaign branch in `redeem`.  
**Real gap:** time window `end_time` (not only `ended_at`) blocks redeem; `claim_expired` vs commitment is undocumented.

**§1 burn_items cap:** Presented as general; only enforced on create (F-3).

**Recommendation:** Rewrite §1–§2.5 after F-1/F-3 decisions; add an explicit risk section for grace-period / outstanding credits.

---

### D-2 — `factory-spec.md` incomplete on roles and closure semantics

| Gap | Detail |
|-----|--------|
| **§2 Roles** | Only Creator / User. Omits `platform_wallet` and `community_wallet` (well described in contract header). |
| **§3.4 Closure** | Describes grace + `claim_expired` → community without saying whether outstanding credits are protected. |
| **§4 Eligibility** | “time window checks” — does not state that `sp.now >= end_time` makes redeem impossible even with credits. |
| **withdraw row** | “send remaining tokens” — omits committed reserve for outstanding credits. |

**Recommendation:** Expand roles; document F-1 policy choice; document commitment formula (post F-2).

---

### D-3 — Historical audit vs living docs

`contracts/audit/audit_reportv2.md` is useful history but:

- Uses pre-ADR-007 names in places (`total_credits_outstanding`, etc.).  
- Claims M-1 fixed on burn batch length — **not true** of current `burn_batch`.  
- Concludes “proceed with testnet” without F-1.

**Recommendation:** Keep v2 as historical; this document is the current pre-deploy gate. Do not cite v2 as ABI/security truth without cross-check.

---

### D-4 — Stale footers / index

`factory-security.md` / contracts README footers still show older dates while ADR-007 and slug work are 2026-07. Index should link this audit and note open findings.

---

## 6. Test coverage gaps (actionable)

| Gap | Suggested test |
|-----|----------------|
| F-1 | Burn → warp past `end_time` → redeem expects chosen policy; burn → grace → `claim_expired` must leave committed balance (or fail if product forbids claim while credits remain) |
| F-2 | Create with `credits_per_redeem = 2`, burn odd credit counts, withdraw amounts match `floor(credits/credits_per_redeem) * reward_amount` — **covered** |
| F-3 | `burn_batch` with 21 items → reject |
| F-5 | Duplicate `token_id` in create `burn_items` → reject — **covered** |
| F-4 | Optional: assert `ExpiredClaimed` if SmartPy harness supports it (**emit already in source**) |

---

## 7. Pre-deploy checklist

Do **not** mark D-14 / mainnet gate complete until:

- [x] **F-1** product policy decided: natural end = forfeit; creator close = grace then claim (coded 2026-07-20)  
- [x] **F-2** commitment uses `credits_per_redeem` (coded + tested 2026-07-20)  
- [x] **F-3** create + `burn_batch` length caps (admin 1–20; hard ceiling)  
- [x] F-2 tests added and green (WSL SmartPy); F-1 creator-close grace tests added  
- [x] F-3 tests green in WSL SmartPy (added in suite; run before redeploy)  
- [x] `factory-spec.md` + `factory-security.md` updated for closure policy + F-2 + F-3  
- [x] **F-4** `ExpiredClaimed` event on `claim_expired` (coded 2026-07-20)  
- [x] **F-5** unique `token_id` on create (`DUPLICATE_TOKEN_ID`; tested 2026-07-20)  

- [x] Successful Shadownet originate of this ABI; app `NEXT_PUBLIC_FACTORY_ADDRESS` updated (2026-07-28: `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`)  

Shadownet deploy of remaining optional findings is acceptable only as a temporary testnet experiment if the team accepts the risk and documents it — not as “audit clean”.

---

## 8. Suggested fix order

1. ~~Decide redeem-after-`end_time` policy~~ (F-1: natural end = forfeit; creator close = grace).  
2. ~~Fix withdraw commitment for `credits_per_redeem` (F-2)~~.  
3. ~~Cap create + `burn_batch` (F-3)~~.  
4. ~~Add F-3 tests~~ (in `test_factory.py`; run in WSL).  
5. Re-run full `test_factory.py` in WSL.  
6. Compile + deploy Shadownet; update env + guides.

---

## 9. Comment / annotation scorecard

| Section | Score | Notes |
|---------|-------|-------|
| Module header | Excellent | Roles + closure narrative |
| Types / FA2 layout | Excellent | Interop rationale present |
| Storage docstring | Good | Matches fields |
| `create_and_deposit` | Good | Atomic story clear |
| `burn_batch` / `redeem` | Good | CEI + eligibility listed |
| `withdraw` | Good | Modes + commitment intent |
| `claim_expired` | Fair | Docstring omits interaction with outstanding credits — **must update after F-1** |
| Admin / recover | Adequate | Short but accurate |
| Views | Adequate | One-liners enough |

Overall: **comments are not the blocker**; **logic + docs drift are**.

---

## 10. References (code anchors)

| Topic | Location |
|-------|----------|
| Grace period | Storage `grace_period` (default `DEFAULT_GRACE_PERIOD`); `set_grace_period` / `get_grace_period`; bounds `GRACE_PERIOD_MIN`..`MAX` |
| Create burn list cap | `create_and_deposit` → ≤ `max_create_burn_items` (`CREATE_BURN_ITEMS_TOO_MANY`) |
| Create unique token ids | `create_and_deposit` → `DUPLICATE_TOKEN_ID` |
| Burn batch cap | `burn_batch` → ≤ `max_burn_batch_items` (`BURN_BATCH_ITEMS_TOO_MANY`) |
| Redeem after end | `redeem` → `CAMPAIGN_ENDED` |
| Redeem after `ended_at` | `redeem` → allow if `credits_outstanding > 0` |
| Withdraw commitment | `withdraw` → `floor(credits_outstanding / credits_per_redeem) * reward_amount` |
| Claim expired full drain | `claim_expired` → `reward_balance = 0` then full transfer |
| Locked tokens | `locked_tokens` + `recover_tokens` |

---

*Burn-to-Redeem Tezos — Factory pre-deploy audit · 2026-07-20*
