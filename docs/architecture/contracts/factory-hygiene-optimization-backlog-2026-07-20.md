# Factory hygiene & optimization backlog — 2026-07-20

**Status:** Material work done — **H-1 / H-3 / H-4 / H-9** fixed; re-audit **RA-1 / RA-2 / RA-3** fixed; cosmetic **H-2 / H-5 / H-6 / H-7 / H-8 deferred** (2026-07-22); **H-10** Accepted  
**Subject:** `contracts/src/factory.py` (+ deploy `contracts/deploy/config.py` notes)  
**Scope:** Organization, hardcoded / magic values, DRY, storage redundancy, gas shape — **not** product-security correctness  
**Related:** [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) (correctness / closure / caps), [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), historical [audit_report.md](../../../contracts/audit/audit_report.md) H-3  
**Auditor note:** Point-in-time review of undeployed source. Complements the pre-deploy audit; does **not** replace it or a third-party mainnet audit.

---

## 0. How to use this doc

Material hygiene and re-audit findings are **closed**. Cosmetic items are **Deferred** — do not schedule them unless gas or maintainability forces a revisit before mainnet ABI lock. Each finding has:

- **ID** (`H-n` / `RA-n`) — stable for checklists / commits  
- **Severity** — High / Medium / Low / Info (hygiene scale below)  
- **Status** — Open | Deferred | Accepted | Fixed  
- **Code anchors** — where to look in `factory.py`  
- **Recommended change** — concrete enough to implement without re-auditing  

Severity guide (this backlog only):

| Level | Meaning |
|-------|---------|
| **High** | Material gas / ops cost under realistic caps (e.g. burn batch at 20 items) |
| **Medium** | Storage waste, inconsistent admin surface, or maintainability that will bite on the next ABI change |
| **Low** | Dead assignments, nested ifs, magic literals that are still correct |
| **Info** | Deploy-config / style; fine to leave |

**Out of scope here:** F-1…F-5 product/security findings (see pre-deploy audit). Do not treat Deferred/cosmetic hygiene items as mainnet blockers unless the team promotes them.

---

## 1. Executive summary

The Factory is **well commented** and follows checks-effects-interactions on money paths. Naming matches [ADR-007](../decisions.md#adr-007).

**Fixed (material):**

1. **`burn_batch` FA2 batching** — **H-1** (`_fa2_transfer_many`; two ops, not `2N`).  
2. **Asymmetric redeem qty cap** — **H-4** (`max_redeem_quantity` storage + admin).  
3. **Storage mirror `burn_token_ids`** — **H-3** (list removed; ids = map keys).  
4. **Deploy wallets** — **H-9** (distinct platform vs community in `config.py`).  
5. **Re-audit** — **RA-1** Strict, **RA-2** Reject duplicates in batch, **RA-3** constructor split asserts.

**Deferred (cosmetic / optional):** H-2 (slug/digits maps), H-5 (private helpers — skip recommended), H-6 / H-7 / H-8 (style). **H-10** Accepted (monolithic module).

**Verdict:** Material hygiene + re-audit are done. Cosmetic items stay deferred — **not** a Shadownet or D-14 gate. Revisit only if create gas or copy-paste drift hurts before mainnet ABI lock.

---

## 2. What already looks good (do not “fix”)

| Area | Note |
|------|------|
| Module header + entrypoint docstrings | Roles, closure, CEI markers |
| FA2 type layout | Explicit Objkt/TZIP-12 `(to_, (token_id, amount))` |
| Module constants | Grace bounds, burn hard cap, withdraw modes, burn address |
| Admin burn caps | `max_create_burn_items` / `max_burn_batch_items` + setters/views |
| Admin grace | Storage `grace_period` + `set_grace_period` / `get_grace_period` |
| Exact tez fees | `WRONG_FEE_AMOUNT`, `INCORRECT_REDEEM_FEE` |
| `_fa2_transfer` / `_fa2_transfer_many` | Separate helpers (SmartPy privates cannot call each other); `burn_batch` uses two batched ops (H-1 fixed) |

---

## 3. Findings

### H-1 — High — `burn_batch` uses `2N` FA2 transfers instead of 2 batched ops

**Status:** Fixed (2026-07-22)

**Fix:** `_fa2_transfer_many` emits one TZIP-12 `transfer` with a full `txs` list. `burn_batch` builds `pull_txs` / `forward_txs` during the validation loop, then after effects issues **two** FA2 ops (user→factory, factory→burn). `_fa2_transfer` stays a separate single-tx helper (SmartPy private methods cannot call each other). ABI unchanged.

**Original finding (kept for history)**

**Code:** `burn_batch` interactions (~lines 569–598): two loops over `burn_items`; each iteration builds a one-tx transfer list, resolves `sp.contract(..., entrypoint="transfer")`, and `sp.transfer`s.

**Why it mattered**

- With `max_burn_batch_items` up to 20 → up to **40** internal FA2 calls per user burn.  
- FA2 `transfer` already accepts a list of `txs` (and can move many token ids in one op).  
- Same loops **inline** FA2 wiring instead of reusing `_fa2_transfer` (or a multi-tx sibling).

**Recommended change (done)**

1. After effects: build one pull `transfer` (`from_=sp.sender`, `txs=[…]` for all items) → factory.  
2. Build one forward `transfer` (`from_=sp.self_address`, `txs=[…]`) → `BURN_ADDRESS`.  
3. Prefer a private `_fa2_transfer_many(contract, from_, list[(to_, token_id, amount)])` (or two calls that accept a `txs` list) so create/redeem stay single-tx and burn shares the helper.  
4. Keep CEI: still compute credits and update storage **before** any FA2 op.  
5. Add/adjust tests: multi-item burn still credits correctly; gas is not asserted in SmartPy unit tests — note “ops count” in a comment or manual Shadownet check.

**Non-goals:** Changing credit math, burn address, or operator approval model.

---

### H-2 — Medium — Slug / nat helpers rebuild large maps every call

**Status:** Deferred (2026-07-22) — not scheduled; revisit only if create gas is painful on Shadownet / before mainnet ABI lock  

**Code:**

- `_string_of_nat` — local `digits = {0:"0", … 9:"9"}` every call  
- `_validate_slug_base` — local `charset` map (~37 keys) every call; then `sp.slice(i, 1, …)` per character  

**Why it mattered**

- Paid on every `create_and_deposit`.  
- Maps as Michelson literals inflate code path size; char loop is O(len) with map lookup.

**If revisited (pick one)**

| Option | Trade-off |
|--------|-----------|
| **A** | Module-level constants for `digits` / `charset` if SmartPy allows reuse without per-call rebuild |
| **B** | Character-class checks without a full map (if expressible in current SmartPy) |
| **C** | Accept cost permanently (status → Accepted) |

Do **not** remove on-chain slug validation without an explicit product decision.

---

### H-3 — Medium — Redundant `burn_token_ids` list + reversed `sp.cons` order

**Status:** Fixed (2026-07-22) — removed on-chain list (option B)

**Fix:** Dropped `burn_token_ids` from `t_campaign` / `create_and_deposit`. Burnable ids are the keys of `burn_amount_by_token_id` only. App `parseCampaign` derives `CampaignData.burn_token_ids` from those keys (sorted) for UI convenience. ABI break — requires Factory redeploy.

**Original finding (kept for history)**

**Code:** `create_and_deposit` built `burn_amount_by_token_id` **and** `burn_token_ids` via `sp.cons` (prepend → **reverse** of input order). On-chain burn path only read the **map**. App/UI/indexers read the list.

**Why it mattered**

- Extra storage bytes per campaign (list mirrored map keys).  
- Wizard / display order could disagree with creator input order.  
- Future on-chain code that iterated the list and assumed input order would be wrong.

**Options considered**

| Option | Trade-off |
|--------|-----------|
| **A** | Preserve order: append/push or reverse after the loop (ABI field kept) |
| **B** | Drop `burn_token_ids` from storage; off-chain derive keys from `burn_amount_by_token_id` (**ABI break**) — **chosen** (order irrelevant; redeploy planned) |

---

### H-4 — Medium — Asymmetric batch caps (`MAX_REDEEM_QUANTITY` hardcoded)

**Status:** Fixed (2026-07-22) — option A

**Fix:** Storage `max_redeem_quantity` (default 20), hard ceiling `MAX_REDEEM_QUANTITY_HARD_CAP`, entrypoint `set_max_redeem_quantity`, view `get_max_redeem_quantity`. Admin Settings + burn UI / `computeMaxRedeemable` read the view. `redeem` asserts `qty <= self.data.max_redeem_quantity`.

**Original finding (kept for history)**

**Code:** Module `MAX_REDEEM_QUANTITY = 20` asserted in `redeem`. Contrast: create/burn caps lived in storage with `set_max_*` / views.

**Why it mattered**

- Admin could tune burn gas bounds without redeploy; redeem batch size required a new originate.  
- Easy to forget when documenting “all batch limits are admin-configurable”.

**Options considered**

| Option | Trade-off |
|--------|-----------|
| **A** | Add storage `max_redeem_quantity` + setter/view (same 1..hard-cap pattern) — **chosen** |
| **B** | Document as intentional hard constant and leave code |

---

### H-5 — Medium — Repeated patterns without private helpers

**Status:** Deferred (2026-07-22) — skip recommended (SmartPy private-method limits); pure refactor, no behaviour change  

| Pattern | Approx. sites | Suggested helper |
|---------|---------------|------------------|
| `assert sp.sender == self.data.platform_wallet` | ~11 admin/recover entrypoints | `_assert_platform_wallet()` |
| Open-campaign `start_time` / `end_time` window | `burn_batch`, `redeem` | `_assert_campaign_time_window(campaign)` |
| `locked_tokens[key] ± amount` | create, redeem, withdraw, claim | `_adjust_locked(contract, token_id, delta)` or add/sub variants |
| Single FA2 transfer | already `_fa2_transfer`; burn uses `_fa2_transfer_many` (H-1) | — |

**If revisited:** Extract helpers only where SmartPy allows (watch nested `match` / storage permissions).

---

### H-6 — Low — `withdraw` dead init + nested mode ifs

**Status:** Deferred (2026-07-22) — cosmetic; behaviour correct  

**Code:** `destination = sp.sender` then always overwritten by mode branches; nested `if mode == … else: if mode == …`.

**If revisited:** Assign only inside branches (or flatter if/elif style SmartPy accepts); drop unused initial value.

---

### H-7 — Low — `claim_expired` empty `if …: pass`

**Status:** Deferred (2026-07-22) — cosmetic; behaviour correct  

**Code:** After grace checks, `if campaign.ended_at.is_some(): pass else: ended_at = Some(now)`.

**If revisited:** Invert to `if not campaign.ended_at.is_some(): …` (or equivalent). Behaviour unchanged.

---

### H-8 — Low — Magic literals that are correct but unnamed

**Status:** Deferred (2026-07-22) — cosmetic; values are correct  

| Literal | Where | Suggestion |
|---------|-------|------------|
| `1000` | fee splits, `SPLIT_MUST_SUM_1000`, min-fee assert | `PER_THOUSAND = 1000` |
| `"-id"` | slug build + slug_base must not end with `-id` | `SLUG_ID_MARKER = "-id"` (single source) |
| Duplicate `params.redeem_fee > 0` | create redeem fee branch | Reuse `uses_custom_redeem_fee` for the ternary |

---

### H-9 — Info — Deploy config wallets equal (testnet)

**Status:** Updated 2026-07-22 — distinct wallets in `config.py` for next originate  
(`PLATFORM_WALLET` = `tz1Kpg…`, `COMMUNITY_WALLET` = `tz1QzK1JPjRFb1conHLuXBKaotcuGdA1f9kq`). Still verify before mainnet; on-chain `set_community_wallet` can change after deploy.

**Code:** `contracts/deploy/config.py`

**Note:** Previously both pointed at `tz1Kpg…`, which confused B4 revenue aggregation on Shadownet. Not a contract bug.

---

### H-10 — Info — Monolithic ~1200-line module

**Status:** Accepted (SmartPy norm)  

Types + FA2 + slug + user flows + admin surface + views in one class. Optional later: clearer section banners or splitting only if the toolchain supports multi-module compose without pain. **Not** a pre-deploy blocker.

---

## 4. Hardcoded inventory (reference)

Intentional vs debt — so a future pass does not “un-hardcode” the wrong things.

| Constant / value | Location | Intentional? | Notes |
|------------------|----------|--------------|-------|
| `BURN_ADDRESS` | module | Yes | Canonical Tezos burn sink |
| `WITHDRAW_TO_*` | module | Yes | Mode enum as nats |
| `GRACE_PERIOD_MIN` / `MAX`, `DEFAULT_GRACE_PERIOD` | module | Yes | Bounds (+ canonical seed comment); initial storage from deploy config |
| `MAX_BURN_ITEMS_HARD_CAP` | module | Yes | Ceiling for admin caps / `__init__` |
| `max_create_burn_items` / `max_burn_batch_items` | storage | Yes | Tunable; initial via `__init__` / `config.py` |
| `grace_period` | storage | Yes | Tunable; initial via `__init__` / `config.py` |
| `MAX_REDEEM_QUANTITY_HARD_CAP` | module | Yes | Ceiling for admin redeem qty / `__init__` |
| `max_redeem_quantity` | storage | Yes | Tunable; initial via `__init__` / `config.py` |
| `NAME_MAX_LEN`, `SLUG_BASE_*` | module | Yes | Spec §2.3 |
| Split basis `1000` | literals | Cosmetic (H-8) | |
| Slug `"-id"` | literals | Cosmetic (H-8) | |
| `charset` / `digits` maps | locals in helpers | Deferred (H-2) | Rebuild cost; accept for now |
| Wallets, fees, splits, initial grace/caps | `deploy/config.py` | Deploy-time | Seeded into storage at originate |

---

## 5. Explicitly not findings

| Topic | Why skipped |
|-------|-------------|
| F-1 closure / natural `end_time` forfeit | Product policy; pre-deploy audit |
| F-2 withdraw commitment formula | Fixed |
| F-3 burn length caps | Fixed |
| F-4 `ExpiredClaimed` | Fixed |
| F-5 `DUPLICATE_TOKEN_ID` | Fixed |
| Missing events on admin setters | Optional indexer nicety; not hygiene priority |
| `recover_tokens` needs FA2 `get_balance` view | Known FA2 trust limitation; security doc |

---

## 6. Suggested fix order

**No active hygiene work scheduled.** Historical order for reference if someone reopens Deferred items:

1. ~~**H-1** — Batch FA2 in `burn_batch` (+ shared multi-tx helper).~~ Done 2026-07-22.  
2. ~~**H-3** — Fix list order **or** drop list.~~ Done 2026-07-22 (dropped list).  
3. ~~**H-4** — Decide redeem quantity: storage + admin **or** document hard constant.~~ Done 2026-07-22 (storage + admin).  
4. ~~**H-9** — Distinct community wallet in config.~~ Done 2026-07-22; re-check before mainnet.  
5. **Deferred:** H-5 (skip recommended), H-2, H-6 / H-7 / H-8 — cosmetic only.  
6. ~~**RA-1 / RA-2 / RA-3**~~ Done 2026-07-22 (Strict / Reject / constructor asserts).

After any ABI-visible change: update `factory-spec.md`, `src/lib/factory.ts`, tests in WSL, then Shadownet redeploy checklist.

---

## 7. Resume checklist

- [x] H-1 batched burn FA2  
- [x] H-2 deferred (not Accepted permanently; revisit only if create gas hurts)  
- [x] H-3 burn_token_ids removed (derive from map off-chain)  
- [x] H-4 redeem quantity: storage + admin set/get  
- [x] H-5 deferred (skip recommended — SmartPy private limits)  
- [x] H-6 deferred (cosmetic withdraw branches)  
- [x] H-7 deferred (cosmetic claim_expired branch)  
- [x] H-8 deferred (named constants / fee ternary)  
- [x] H-9 distinct community wallet in `config.py` (2026-07-22; re-check before mainnet)  
- [x] RA-1 / RA-2 / RA-3 fixed (see §9)  
- [x] Spec + this doc statuses updated (2026-07-22 deferral pass)

---

## 8. Code anchors (quick map)

| Topic | Where in `contracts/src/factory.py` |
|-------|-------------------------------------|
| Module constants | Top of `factory_module` (`DEFAULT_GRACE_*`, `MAX_*`, `BURN_ADDRESS`, withdraw modes) |
| `_fa2_transfer` | Private helper (single tx) |
| `_string_of_nat` / `_validate_slug_base` | Private helpers (H-2) |
| Create burn map | `create_and_deposit` → `burn_amount_by_token_id` only (H-3; no `burn_token_ids`) |
| Burn FA2 batching | `burn_batch` → `_fa2_transfer_many` twice (pull then forward); H-1 |
| Redeem qty cap | Storage `max_redeem_quantity`; `set_max_redeem_quantity` / `get_max_redeem_quantity`; hard ceiling `MAX_REDEEM_QUANTITY_HARD_CAP` (H-4) |
| Fee `1000` splits | `redeem` fee branch (H-8) |
| Withdraw modes | `withdraw` destination (H-6) |
| Claim empty if | `claim_expired` effects (H-7) |
| Platform asserts | All `set_*` / `recover_*` / propose (H-5) |
| Locked updates | create / redeem / withdraw / claim (H-5) |

Deploy wallets: `contracts/deploy/config.py` (H-9).

---

## 9. Full re-audit addendum (2026-07-22)

This section captures the **post-H1/H3/H4** full pass on `contracts/src/factory.py`
plus a fresh run of `contracts/tests/test_factory.py` in WSL (green).

### RA-1 — Medium — `burn_batch` can mint credits that can never be redeemed (per-address cap)

**Status:** Partially fixed (2026-07-22) — **Strict guard added, but incomplete.** See [factory-audit-2026-07-22.md](factory-audit-2026-07-22.md) **AR-1**: the assert only catches burns *after* a wallet has already redeemed to `per_address_max`; in the normal burn-before-redeem flow credits can still be accumulated past the cap and stranded. Reopen with AR-1's suggested pending+redeemed check before mainnet.

`burn_batch` asserts `redeem_quantity_by_user < per_address_max` (when `per_address_max > 0`) before granting credits. UI blocks burn and prints:

```text
ERROR: REDEEM LIMIT REACHED FOR THIS WALLET
ACTION: BURN WOULD EARN CREDITS YOU CANNOT REDEEM
```

Regression: `test_per_address_max_limit` expects the second `burn_batch` to fail with `PER_ADDRESS_MAX_REACHED`.

### RA-2 — Medium — Duplicate `token_id` rows inside one `burn_batch` can under-credit users

**Status:** Fixed (2026-07-22) — **Reject**

`burn_batch` asserts unique `token_id` per row (`DUPLICATE_TOKEN_ID_IN_BATCH`), matching create’s uniqueness rule. Editions of one id still use a single `(token_id, amount)` row; distinct ids in one batch remain allowed.

**Example (blocked)**

`burn_amount=3`, rows `(token=0, amount=4)` + `(token=0, amount=5)` → reject (would have been `floor(4/3)+floor(5/3)=2` vs aggregated `floor(9/3)=3`).

Regression: `test_burn_batch_rejects_duplicate_token_id`.

### RA-3 — Low — Split invariants are validated in setters, but not validated in constructor

**Status:** Fixed (2026-07-22)

**Code path**

- `set_redeem_fee_split` validates sum == 1000.
- `set_redeem_min_fee_split` validates community <= 1000.
- `__init__` now mirrors both asserts (`SPLIT_MUST_SUM_1000`, `INVALID_PERCENT`) so a
  misconfigured originate fails fast.

**Impact**

A misconfigured originate script could deploy invalid split values that later cause
unexpected economics or failures in fee distribution paths.

**Recommendation**

Mirror critical split/bounds asserts in `__init__` so bad deployments fail fast.

### Re-audit test signal

- WSL run: `python3 tests/test_factory.py` → green (no failing tests).
- RA-1: `test_per_address_max_limit`. RA-2: `test_burn_batch_rejects_duplicate_token_id`.
- RA-3: constructor asserts; covered by valid originate in `setup_test_env` + deploy config.

### Resume checklist (re-audit) — closed

No pending product decisions. Policies locked 2026-07-22:

- [x] RA-1 policy — **Strict** (`PER_ADDRESS_MAX_REACHED` on `burn_batch` when redeem cap already hit). Rationale: burn exists to earn redeemable credits; minting dead credits is not a product path.  
- [x] RA-2 policy — **Reject** (`DUPLICATE_TOKEN_ID_IN_BATCH`), same uniqueness rule as create.  
- [x] Tests for RA-2 before redeploy.  
- [x] Constructor invariants from RA-3.

---

## 10. Relationship to other audits

| Document | Role vs this backlog |
|----------|----------------------|
| [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) | Correctness, closure policy, caps, doc drift — **ship gate** |
| This file | Hygiene / gas / DRY — **follow-up pass** |
| [contracts/audit/audit_report.md](../../../contracts/audit/audit_report.md) | Historical; H-3 list reverse still relevant |
| [contracts/audit/audit_reportv2.md](../../../contracts/audit/audit_reportv2.md) | Historical; do not cite as current ABI |

---

*Burn-to-Redeem Tezos — Factory hygiene & optimization backlog · 2026-07-20 (status refresh 2026-07-22)*
