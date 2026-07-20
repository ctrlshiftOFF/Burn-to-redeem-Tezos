# Factory hygiene & optimization backlog — 2026-07-20

**Status:** Open — documented only; **no code changes yet**  
**Subject:** `contracts/src/factory.py` (+ deploy `contracts/deploy/config.py` notes)  
**Scope:** Organization, hardcoded / magic values, DRY, storage redundancy, gas shape — **not** product-security correctness  
**Related:** [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) (correctness / closure / caps), [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), historical [audit_report.md](../../../contracts/audit/audit_report.md) H-3  
**Auditor note:** Point-in-time review of undeployed source. Complements the pre-deploy audit; does **not** replace it or a third-party mainnet audit.

---

## 0. How to use this doc

Resume work by picking an item from [§6 Suggested fix order](#6-suggested-fix-order). Each finding has:

- **ID** (`H-n`) — stable for checklists / commits  
- **Severity** — High / Medium / Low / Info (hygiene scale below)  
- **Status** — Open | Accepted | Fixed  
- **Code anchors** — where to look in `factory.py`  
- **Recommended change** — concrete enough to implement without re-auditing  

Severity guide (this backlog only):

| Level | Meaning |
|-------|---------|
| **High** | Material gas / ops cost under realistic caps (e.g. burn batch at 20 items) |
| **Medium** | Storage waste, inconsistent admin surface, or maintainability that will bite on the next ABI change |
| **Low** | Dead assignments, nested ifs, magic literals that are still correct |
| **Info** | Deploy-config / style; fine to leave |

**Out of scope here:** F-1…F-5 product/security findings (see pre-deploy audit). Do not treat “Open” hygiene items as mainnet blockers unless the team promotes them.

---

## 1. Executive summary

The Factory is **well commented** and follows checks-effects-interactions on money paths. Naming matches [ADR-007](../decisions.md#adr-007). Remaining debt is mostly:

1. **`burn_batch` emits up to `2N` FA2 operations** instead of batching into two multi-`txs` transfers (largest gas win).  
2. **Duplicated FA2 / auth / time-window / locked-token patterns** instead of private helpers.  
3. **Asymmetric limits** — burn list caps are admin-settable; `MAX_REDEEM_QUANTITY` is a hard constant.  
4. **Storage mirror** `burn_token_ids` + `burn_amount_by_token_id`, with list built via `sp.cons` (**reversed order** — historical H-3 still present).  
5. **Slug validation** rebuilds large literal maps (`charset`, `digits`) on every create.

**Verdict for later work:** Safe to ship Shadownet without these fixes if gas and UX order are acceptable; worth a dedicated hygiene pass **before** locking a mainnet ABI if batch sizes stay at 20.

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
| `_fa2_transfer` helper | Used on create / redeem / withdraw / claim / recover — **not** on `burn_batch` loops |

---

## 3. Findings

### H-1 — High — `burn_batch` uses `2N` FA2 transfers instead of 2 batched ops

**Status:** Open  

**Code:** `burn_batch` interactions (~lines 569–598): two loops over `burn_items`; each iteration builds a one-tx transfer list, resolves `sp.contract(..., entrypoint="transfer")`, and `sp.transfer`s.

**Why it matters**

- With `max_burn_batch_items` up to 20 → up to **40** internal FA2 calls per user burn.  
- FA2 `transfer` already accepts a list of `txs` (and can move many token ids in one op).  
- Same loops **inline** FA2 wiring instead of reusing `_fa2_transfer` (or a multi-tx sibling).

**Recommended change**

1. After effects: build one pull `transfer` (`from_=sp.sender`, `txs=[…]` for all items) → factory.  
2. Build one forward `transfer` (`from_=sp.self_address`, `txs=[…]`) → `BURN_ADDRESS`.  
3. Prefer a private `_fa2_transfer_many(contract, from_, list[(to_, token_id, amount)])` (or two calls that accept a `txs` list) so create/redeem stay single-tx and burn shares the helper.  
4. Keep CEI: still compute credits and update storage **before** any FA2 op.  
5. Add/adjust tests: multi-item burn still credits correctly; gas is not asserted in SmartPy unit tests — note “ops count” in a comment or manual Shadownet check.

**Non-goals:** Changing credit math, burn address, or operator approval model.

---

### H-2 — Medium — Slug / nat helpers rebuild large maps every call

**Status:** Open  

**Code:**

- `_string_of_nat` — local `digits = {0:"0", … 9:"9"}` every call  
- `_validate_slug_base` — local `charset` map (~37 keys) every call; then `sp.slice(i, 1, …)` per character  

**Why it matters**

- Paid on every `create_and_deposit`.  
- Maps as Michelson literals inflate code path size; char loop is O(len) with map lookup.

**Recommended change (pick one)**

| Option | Trade-off |
|--------|-----------|
| **A** | Module-level constants for `digits` / `charset` if SmartPy allows reuse without per-call rebuild |
| **B** | Character-class checks without a full map (if expressible in current SmartPy) |
| **C** | Accept cost; keep on-chain validation as source of truth (UI already mirrors rules) |

Do **not** remove on-chain slug validation without an explicit product decision.

---

### H-3 — Medium — Redundant `burn_token_ids` list + reversed `sp.cons` order

**Status:** Open (historical [audit_report.md](../../../contracts/audit/audit_report.md) H-3 never fully closed)

**Code:** `create_and_deposit` builds `burn_amount_by_token_id` **and** `burn_token_ids` via `sp.cons` (prepend → **reverse** of input order). On-chain burn path only reads the **map**. App/UI/indexers read the list (`src/lib/factory.ts`, burn page filter, terminal status).

**Why it matters**

- Extra storage bytes per campaign (list mirrors map keys).  
- Wizard / display order can disagree with creator input order.  
- Future on-chain code that iterates the list and assumes input order would be wrong.

**Recommended change (pick one)**

| Option | Trade-off |
|--------|-----------|
| **A** | Preserve order: append/push or reverse after the loop (ABI field kept) |
| **B** | Drop `burn_token_ids` from storage; off-chain derive keys from `burn_amount_by_token_id` (**ABI break** — needs redeploy + `factory.ts` + docs) |

If keeping the field, add a test that create order matches stored list order.

---

### H-4 — Medium — Asymmetric batch caps (`MAX_REDEEM_QUANTITY` hardcoded)

**Status:** Open  

**Code:** Module `MAX_REDEEM_QUANTITY = 20` asserted in `redeem`. Contrast: create/burn caps live in storage with `set_max_*` / views (hard ceiling `MAX_BURN_ITEMS_HARD_CAP`).

**Why it matters**

- Admin can tune burn gas bounds without redeploy; redeem batch size requires a new originate.  
- Easy to forget when documenting “all batch limits are admin-configurable”.

**Recommended change (pick one)**

| Option | Trade-off |
|--------|-----------|
| **A** | Add storage `max_redeem_quantity` + setter/view (same 1..hard-cap pattern) |
| **B** | Document as intentional hard constant in `factory-spec.md` and leave code |

---

### H-5 — Medium — Repeated patterns without private helpers

**Status:** Open  

| Pattern | Approx. sites | Suggested helper |
|---------|---------------|------------------|
| `assert sp.sender == self.data.platform_wallet` | ~11 admin/recover entrypoints | `_assert_platform_wallet()` |
| Open-campaign `start_time` / `end_time` window | `burn_batch`, `redeem` | `_assert_campaign_time_window(campaign)` |
| `locked_tokens[key] ± amount` | create, redeem, withdraw, claim | `_adjust_locked(contract, token_id, delta)` or add/sub variants |
| Single FA2 transfer | already `_fa2_transfer`; burn loops inline | see H-1 |

**Recommended change:** Extract helpers only where SmartPy allows (watch nested `match` / storage permissions). No behaviour change; reduce copy-paste drift on the next admin entrypoint.

---

### H-6 — Low — `withdraw` dead init + nested mode ifs

**Status:** Open (pre-deploy F-6 hygiene note)

**Code:** `destination = sp.sender` then always overwritten by mode branches; nested `if mode == … else: if mode == …`.

**Recommended change:** Assign only inside branches (or flatter if/elif style SmartPy accepts); drop unused initial value.

---

### H-7 — Low — `claim_expired` empty `if …: pass`

**Status:** Open  

**Code:** After grace checks, `if campaign.ended_at.is_some(): pass else: ended_at = Some(now)`.

**Recommended change:** Invert to `if not campaign.ended_at.is_some(): …` (or equivalent). Behaviour unchanged.

---

### H-8 — Low — Magic literals that are correct but unnamed

**Status:** Open  

| Literal | Where | Suggestion |
|---------|-------|------------|
| `1000` | fee splits, `SPLIT_MUST_SUM_1000`, min-fee assert | `PER_THOUSAND = 1000` |
| `"-id"` | slug build + slug_base must not end with `-id` | `SLUG_ID_MARKER = "-id"` (single source) |
| Duplicate `params.redeem_fee > 0` | create redeem fee branch | Reuse `uses_custom_redeem_fee` for the ternary |

---

### H-9 — Info — Deploy config wallets equal (testnet)

**Status:** Accepted for testnet; warn before mainnet  

**Code:** `contracts/deploy/config.py` — `PLATFORM_WALLET` and `COMMUNITY_WALLET` both `tz1Kpg…`.

**Note:** Known for B4 revenue aggregation confusion on Shadownet. Not a contract bug. Before mainnet originate, set distinct treasuries.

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
| `DEFAULT_GRACE_PERIOD` / `MIN` / `MAX` | module | Yes | Bounds for admin set |
| `MAX_BURN_ITEMS_HARD_CAP` | module | Yes | Ceiling for admin caps |
| `max_create_burn_items` / `max_burn_batch_items` | storage | Yes | Tunable |
| `grace_period` | storage | Yes | Tunable |
| `MAX_REDEEM_QUANTITY` | module only | **Debt (H-4)** | Not tunable |
| `NAME_MAX_LEN`, `SLUG_BASE_*` | module | Yes | Spec §2.3 |
| Split basis `1000` | literals | Cosmetic (H-8) | |
| Slug `"-id"` | literals | Cosmetic (H-8) | |
| `charset` / `digits` maps | locals in helpers | Debt (H-2) | Rebuild cost |
| Platform/community fee mutez | `deploy/config.py` | Deploy-time | Not in Michelson |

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

When returning to this backlog:

1. **H-1** — Batch FA2 in `burn_batch` (+ shared multi-tx helper). Highest user-facing gas impact.  
2. **H-3** — Fix list order **or** drop list (decide ABI impact first).  
3. **H-4** — Decide redeem quantity: storage + admin **or** document hard constant.  
4. **H-5** — Extract `_assert_platform_wallet` / time window / locked adjust (pure refactor).  
5. **H-2** — Slug/nat map cost (only if create gas becomes an issue).  
6. **H-6 / H-7 / H-8** — Cosmetic cleanup in the same PR as H-5 if touching those lines.  
7. **H-9** — Before mainnet deploy only.

After any ABI-visible change (H-1 multi-tx is usually invisible; H-3-B / H-4-A are visible): update `factory-spec.md`, `src/lib/factory.ts`, tests in WSL, then Shadownet redeploy checklist.

---

## 7. Resume checklist

- [ ] H-1 batched burn FA2  
- [ ] H-2 slug/digits map strategy chosen + done or Accepted  
- [ ] H-3 burn_token_ids order or removal  
- [ ] H-4 redeem quantity: storage or documented Accepted  
- [ ] H-5 private helpers  
- [ ] H-6 withdraw mode branch cleanup  
- [ ] H-7 claim_expired empty branch  
- [ ] H-8 named constants / fee ternary  
- [ ] H-9 distinct mainnet wallets in `config.py`  
- [ ] Spec + this doc statuses updated in the same turn as code  

---

## 8. Code anchors (quick map)

| Topic | Where in `contracts/src/factory.py` |
|-------|-------------------------------------|
| Module constants | Top of `factory_module` (`DEFAULT_GRACE_*`, `MAX_*`, `BURN_ADDRESS`, withdraw modes) |
| `_fa2_transfer` | Private helper (single tx) |
| `_string_of_nat` / `_validate_slug_base` | Private helpers (H-2) |
| Create burn list + `sp.cons` | `create_and_deposit` effects (H-3) |
| Burn double loop | `burn_batch` interactions (H-1) |
| Redeem qty cap | `redeem` → `MAX_REDEEM_QUANTITY` (H-4) |
| Fee `1000` splits | `redeem` fee branch (H-8) |
| Withdraw modes | `withdraw` destination (H-6) |
| Claim empty if | `claim_expired` effects (H-7) |
| Platform asserts | All `set_*` / `recover_*` / propose (H-5) |
| Locked updates | create / redeem / withdraw / claim (H-5) |

Deploy wallets: `contracts/deploy/config.py` (H-9).

---

## 9. Relationship to other audits

| Document | Role vs this backlog |
|----------|----------------------|
| [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) | Correctness, closure policy, caps, doc drift — **ship gate** |
| This file | Hygiene / gas / DRY — **follow-up pass** |
| [contracts/audit/audit_report.md](../../../contracts/audit/audit_report.md) | Historical; H-3 list reverse still relevant |
| [contracts/audit/audit_reportv2.md](../../../contracts/audit/audit_reportv2.md) | Historical; do not cite as current ABI |

---

*Burn-to-Redeem Tezos — Factory hygiene & optimization backlog · 2026-07-20*
