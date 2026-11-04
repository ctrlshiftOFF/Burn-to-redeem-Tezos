# Redeem fee model: creator fee + platform surcharge

**Status:** In progress — **§11 live on Shadownet**; branch adds create-time fee floor guard; production switch pending  
**Scope:** Active formula = capped surcharge (`min(% × F, redeem_fee_default)`) with admin bound at 25%. Branch now enforces custom fee floor at create (`F == 0` or `F >= redeem_fee_default`). Remaining work is E2E + env/doc cleanup for production switch.  
**Depends on:** `contracts/src/factory.py` `redeem` / `set_redeem_platform_surcharge`, `contracts/deploy/config.py`  
**Related:** [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md), [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3–§4, [campaign-revenue-analytics.md](campaign-revenue-analytics.md)  
**ADR / decisions:** [D-20](../architecture/decisions.md#d-ids)  
**Last updated:** 2026-11-04

This document records the reasoning behind a pricing-model decision for the redeem fee, worked out interactively (numeric scenarios, not just a conclusion). §10 originated as `KT1RPwbiFac6WpFRH6GEgvK7C9bd78ZRdgQK` (uncapped %). §11 is now deployed as `KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR` with the capped surcharge model.

---

## 1. Problem

Two separate issues came up together while thinking about a "batch redeem" discount:

1. **The redeem fee is charged once per transaction, not per unit.** `redeem({ campaign_id, quantity })` charges `campaign.redeem_fee` regardless of `quantity` (1–20). A user redeeming 5 units in one call pays the same fee as redeeming 1. This already exists in the shipped contract and UI (`BATCH` control in the redeem panel) — it is not a new feature, but its economics were never modeled.
2. **The current fee split creates a perverse incentive for the platform.** When a creator sets `redeem_fee = 0`, the app charges `redeem_fee_default` split **community / platform only** (no creator cut). When a creator sets a custom fee, that fee is split **creator / community / platform** — but the platform's cut of a custom fee (`REDEEM_SPLIT_PLATFORM_PER_THOUSAND = 50`, i.e. 5%) is much smaller than its cut of the default (`REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND` leaves the rest, effectively ~80%, to the platform). Modeled at scale (§4), **the platform earns more when creators charge nothing than when they monetize** — an incentive that works against the product's own goal of creators earning from their campaigns.

Both are pricing-model questions. This doc settles the fee **shape** and keeps amounts admin-configurable. §4–§5 tables remain sensitivity scenarios.

---

## 2. Assumptions used throughout

§4–§5 mutez are illustrative except where §6 / §10 / §11 name a seed. **1 tez = 1,000,000 mutez** (`sp.mutez(500_000)` is 0.5 tez, not 5; 5 tez is `sp.mutez(5_000_000)`).

| Assumption | Value | Why |
|---|---|---|
| Redeems per campaign | 50 (campaign total, not per user) | Small artist community; **rule of thumb: one redeem per collector**, not per-user batching |
| Campaigns per month | 5–10 | Realistic near-term volume |
| Creation fee | 5 XTZ, 100% to platform | Matches the existing `platform_fee` *mechanic* (today's shipped mutez is 0.5 XTZ) |
| Quote | 1 XTZ = $0.20 | Round number for USD framing |
| Creator-fee split | 75% creator / 20% community / 5% platform | Matches `contracts/deploy/config.py` today; kept for modeling, not re-derived |
| Platform surcharge when `fee > 0` | 20% of creator fee (per tx) | Seed in test branch via config; admin-tunable by new entrypoint |

§4.1–§4.3 and §5 use **50 calls of `Q = 1`** (the document centre). §4.4 and §7 replay the same 50 units as **10 calls of `Q = 5`** so the batch rule is visible.

---

## 3. Two models compared

### Model A — "either/or" (today's contract behavior)

- Creator sets `redeem_fee = 0` → charge only `redeem_fee_default`, split community/platform.
- Creator sets `redeem_fee > 0` → charge only that value, split creator/community/platform.
- **These never combine.** The default never applies when a creator charges something.
- Fee is once per call, independent of `quantity`.

### Model B — creator fee + platform surcharge (accepted)

- If creator sets `F = 0`, redeem charges `redeem_fee_default` once (split by `redeem_min_fee_community_per_thousand`).
- If creator sets `F > 0`, redeem charges `Q × F` plus a platform surcharge computed from `F` once per call.
- `Q × F` keeps the existing 75/20/5 split.

```text
fee = 0:     amount = redeem_fee_default
fee > 0:     amount = (Q × F) + surcharge(F)
             where surcharge(F) = min(
               floor(F × platform_surcharge_per_thousand / 1000),
               redeem_fee_default
             )
```

The creator keeps their share of `Q × F`; surcharge is additional platform revenue.

---

## 4. Scenario tables

All tables below use 50 units/campaign and the §2 quote. **These are legacy toll-model scenarios kept as pricing sensitivity context** from earlier exploration; they are not the active implementation formula from §3/§10.

### 4.1 Toll = 5 XTZ, creator fee 0 vs 5 XTZ, 50 redeems (`Q = 1`)

| | Model A (fee = 0) | Model A (fee = 5) | Model B (fee = 0, toll only) | Model B (fee = 5, toll + fee) |
|---|---|---|---|---|
| Paid per redeem | 5 XTZ ($1.00) | 5 XTZ ($1.00) | 5 XTZ ($1.00) | **10 XTZ ($2.00)** |
| Campaign total (50) | $50.00 | $50.00 | $50.00 | **$100.00** |
| Creator (net) | $0 | $37.50 | $0 | $37.50 (same) |
| Community | $25.00 | $10.00 | $25.00 (50% of toll) | **$10.00** (20% of fee only) |
| Platform | $25.00 | $2.50 | $25.00 | **$52.50** (full toll + 5%) |

Observation: stacking doubles the collector's cost when a creator monetizes ($1 → $2/redeem) but **does not change the creator's take at all**. This is why the team explored alternatives for paid campaigns. These numbers remain as baseline context only; current implementation is the surcharge model in §10.

### 4.2 Toll = 2 XTZ — Model A (the perverse incentive)

Repeating §4.1 with a 2 XTZ toll and creator fee swept from 0–15 XTZ (Model A, "either/or", 50 redeems, 5 XTZ creation fee to platform). When `fee > 0` there is no toll — that is A's either/or.

| Creator fee | Paid/redeem | Campaign total (50) | Creator net (−5 XTZ creation) | Community | Platform (+ creation) |
|---|---|---|---|---|---|
| 0 (toll 2) | 2 XTZ ($0.40) | $20.00 | **−$1.00** | $10.00 | **$11.00** |
| 1 | 1 XTZ ($0.20) | $10.00 | $6.50 | $2.00 | $1.50 |
| 5 | 5 XTZ ($1.00) | $50.00 | $36.50 | $10.00 | $3.50 |
| 10 | 10 XTZ ($2.00) | $100.00 | $74.00 | $20.00 | $6.00 |
| 15 | 15 XTZ ($3.00) | $150.00 | $111.50 | $30.00 | $8.50 |

**This is the perverse-incentive table.** Platform revenue at fee = 0 ($11.00) is higher than at *any* tested fee value up to 15 XTZ ($1.50–$8.50). A creator charging more never fully closes that gap in Model A, because the platform's cut of a custom fee (5%) is much smaller than its cut of the (unstacked) default.

### 4.3 Same sweep, Model B, `Q = 1` (50 calls)

Historical toll scenario: toll 2 XTZ always. When `fee > 0`, that toll is 100% platform; the 75/20/5 split applies only to `F`.

| Creator fee | Paid/redeem | Campaign total (50) | Creator net | Community | Platform (+ creation) |
|---|---|---|---|---|---|
| 0 | 2 XTZ ($0.40) | $20.00 | −$1.00 | $10.00 | $11.00 |
| 1 | 3 XTZ ($0.60) | $30.00 | $6.50 | **$2.00** | **$21.50** |
| 5 | 7 XTZ ($1.40) | $70.00 | $36.50 | $10.00 | **$23.50** |
| 10 | 12 XTZ ($2.40) | $120.00 | $74.00 | $20.00 | **$26.00** |
| 15 | 17 XTZ ($3.40) | $170.00 | $111.50 | $30.00 | **$28.50** |

Creator's net is **identical** to Model A at every fee value (the toll was never his). Platform now grows **with** creator monetization from the first paid row ($21.50 already beats the $11.00 free line). That is the core reason to choose Model B.

Community at `fee = 1` is lower than at `fee = 0` ($2 vs $10): a token fee removes the 50/50 toll share and the 20% slice does not yet make it up. At these modeled numbers community matches the free line again around `fee = 5`. Wizard guidance should push a real fee band, not a token amount.

### 4.4 Same sweep, Model B, 50 units as 10 batches of `Q = 5`

Historical toll scenario: `amount = 1 × toll + Q × F` per call. Ten calls, fifty tokens. Creator fee is summed; the toll is not.

| Creator fee | Paid / unit | Campaign total (50) | Creator net | Community | Platform (+ creation) |
|---|---|---|---|---|---|
| 0 | 0.4 XTZ ($0.08) | $4.00 | −$1.00 | $2.00 | $3.00 |
| 1 | 1.4 XTZ ($0.28) | $14.00 | $6.50 | **$2.00** | $5.50 |
| 5 | 5.4 XTZ ($1.08) | $54.00 | $36.50 | **$10.00** | $7.50 |
| 10 | 10.4 XTZ ($2.08) | $104.00 | $74.00 | **$20.00** | $10.00 |
| 15 | 15.4 XTZ ($3.08) | $154.00 | $111.50 | **$30.00** | $12.50 |

Creator net matches §4.3 on every row. When `fee > 0`, **community does not depend on batch size** — only on `Q × F × 20%`. The batch discount is the missing tolls, 100% platform. When `fee = 0`, 50/50 still applies, so batching shrinks the only pie (campaign $20 → $4). That is the accepted cost of "one transaction, one toll," and it stays rare if the usual case is one redeem per collector.

One collector, toll 2, `F = 5`, five tokens:

| | 5 calls of `Q = 1` | 1 batch of `Q = 5` |
|---|---|---|
| Collector pays | 35 XTZ | 27 XTZ |
| Toll (100% platform) | 10 XTZ | **2 XTZ** |
| Creator fee (75 / 20 / 5) | 25 XTZ | **25 XTZ** |
| Creator 75% | 18.75 XTZ | **18.75 XTZ** |
| Community 20% | 5 XTZ | **5 XTZ** |
| Platform (toll + 5%) | 11.25 XTZ | 3.25 XTZ |

---

## 5. Monthly view (why one campaign is not enough)

A single campaign can look fine in isolation and still hide a bad incentive at scale. Historical monthly sensitivity: `Q = 1`, toll 2 XTZ, fee 5 XTZ where charged, 5 XTZ creation, 50 redeems/campaign.

| Mix | Campaigns | Model A — Platform | Model A — Community | Model B — Platform | Model B — Community |
|---|---|---|---|---|---|
| 80% free / 20% paid | 5 | $47.50 | $50.00 | **$67.50** | $50.00 |
| 50% / 50% | 5 | $36.25 | $50.00 | **$86.25** | $50.00 |
| 20% free / 80% paid | 5 | $25.00 | $50.00 | **$105.00** | $50.00 |
| 80% free / 20% paid | 10 | $95.00 | $100.00 | **$135.00** | $100.00 |
| 50% / 50% | 10 | $72.50 | $100.00 | **$172.50** | $100.00 |
| 20% free / 80% paid | 10 | $50.00 | $100.00 | **$210.00** | $100.00 |

**The decisive pattern:** in Model A, platform revenue *falls* as adoption of paid campaigns rises (a "successful" month is a worse month for the platform). In Model B, platform revenue *rises* with adoption — and more sharply than in the old 50/50-on-paid draft, because the toll on paid campaigns is now 100% platform.

Community is **flat** in this table only because `fee = 5` makes `20% × 5 XTZ × 50` equal `50% × 2 XTZ × 50`. At a lower creator fee community would sit below the free line; at a higher fee it would sit above. Platform alignment does not depend on that coincidence.

---

## 6. Decision

**Adopt Model B with platform surcharge on creator fee.** See [D-20](../architecture/decisions.md#d-ids).

- If creator fee `F` is zero, redeem charges `redeem_fee_default` once (default-fee split path).
- If creator fee `F` is above zero, redeem charges `(quantity × F) + surcharge(F)` where surcharge is per-thousand of `F`, once per transaction.
- `quantity × F` keeps the 75/20/5 split (creator/community/platform).
- `surcharge(F)` goes 100% to platform.

**Config seed (originate + admin-tunable afterwards):**

Current deployed seed (`§11`) sets `REDEEM_FEE_DEFAULT` / `PLATFORM_FEE` to 5 tez, keeps surcharge seed at 20%, and caps surcharge mutez at `redeem_fee_default`.

---

## 7. Batch rule (accepted)

Issue 1 from §1 is settled by quantity multiplying creator fee.

- `F = 0`: collector pays default fee once, regardless of quantity.
- `F > 0`: collector pays `quantity × F`, plus one surcharge computed from `F`, **capped at `redeem_fee_default`** (§11).
- Surcharge does not multiply by quantity (one platform checkout per call).
- Hard ceiling `MAX_REDEEM_QUANTITY_HARD_CAP = 20` stays a scalability allowance.

---

## 8. Out of this contract pass

- Renaming storage keys (`redeem_fee_default` → `redeem_toll`, drop `uses_custom_redeem_fee`) — keep names, change meaning.
- Reverting paid campaigns to a **flat 5 TEZ** platform extra (rejected 2026-09-15: crushes small `F`).
- Per-unit toll and discount-curve alternatives (this pass uses surcharge model).

---

## 9. Related documents

| Document | Role |
|---|---|
| [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md) | Original fee/donation design options — predates this stacking decision |
| [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3, §4 | Contract behavior reference (Model A history + Model B successor notes) |
| [decisions.md](../architecture/decisions.md#d-ids) | D-20 |
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | Reads redeem fee flows via TzKT — will need updating once stacking ships |

---

## 10. First deployment snapshot (historical)

§10 was the first Model B deployment on 2026-09-15 (`KT1RPwbiFac6WpFRH6GEgvK7C9bd78ZRdgQK`). It introduced `% × F` surcharge but without mutez cap and with surcharge admin bound up to 100%.

### 10.1 `contracts/deploy/config.py`

| Constant | Before | Test branch |
|---|---|---|
| `REDEEM_FEE_DEFAULT` | `sp.mutez(500_000)` | unchanged (admin-tunable default fee when `F = 0`) |
| `REDEEM_SPLIT_*` | 200 / 750 / 50 | unchanged |
| `REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND` | 200 | unchanged |
| `REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND` | n/a | **200** (new; 20% of creator fee once per redeem tx) |
| `PLATFORM_FEE` | `sp.mutez(500_000)` | unchanged |

### 10.2 Storage and admin controls

| Item | Behavior in test branch |
|---|---|
| `campaign.redeem_fee` | Stores creator fee `F` exactly as submitted (0 allowed). |
| `redeem_fee_default` | Used only when `F = 0`. Managed by existing `set_redeem_fee_default`. |
| `redeem_platform_surcharge_per_thousand` | New storage field. Managed by new `set_redeem_platform_surcharge` / `get_redeem_platform_surcharge`. |

### 10.3 `create_and_deposit`

No more substitution with default fee:

```text
# before
campaign.redeem_fee = params.redeem_fee if params.redeem_fee > 0 else redeem_fee_default

# now
campaign.redeem_fee = params.redeem_fee
```

### 10.4 `redeem` formula and payout

```text
F = campaign.redeem_fee
if F == 0:
  expected = redeem_fee_default
else:
  expected = (qty * F) + floor(F * redeem_platform_surcharge_per_thousand / 1000)
assert sp.amount == expected
```

Payout:

1. If `F == 0`: split `redeem_fee_default` by `redeem_min_fee_community_per_thousand`.
2. If `F > 0`: split `qty * F` by `redeem_split_*`, send remainder to platform.
3. If `F > 0`: send surcharge amount 100% to platform.

### 10.5 SmartPy tests added/updated

- `test_redeem_creator_no_split`: creator fee stays 0 on campaign storage.
- `test_redeem_quantity_three_single_call`: fee scales with quantity (`3 * F`).
- `test_set_redeem_platform_surcharge`: admin setter/view for surcharge.
- `test_redeem_creator_fee_with_platform_surcharge`: exact amount includes surcharge.
- `test_redeem_creator_fee_surcharge_wrong_amount_rejected`: missing multiplier/surcharge fails with `INCORRECT_REDEEM_FEE`.

Compile path remains WSL-only (`contracts-wsl`).

### 10.6 Deploy record

Shadownet first deployment completed on 2026-09-15:

- Origination operation: `ooddQdbuQs37dkeCo3RuDE6Tr52urxpWVjhtVMMNnDx57N1JiC9`
- Factory address: `KT1RPwbiFac6WpFRH6GEgvK7C9bd78ZRdgQK`
- Explorer: [https://shadownet.tzkt.io/KT1RPwbiFac6WpFRH6GEgvK7C9bd78ZRdgQK](https://shadownet.tzkt.io/KT1RPwbiFac6WpFRH6GEgvK7C9bd78ZRdgQK)

---

## 11. Capped surcharge deployment (current)

**Status:** Implemented and deployed on 2026-09-16.

### Why

§10 surcharge is `% of F` with only a 100% admin bound. A 50 XTZ creator fee at 50% charges **25 XTZ** extra once per tx — too much. A flat 5 XTZ extra on every paid redeem was rejected: at `F = 1` the collector would pay 6 XTZ and the extra would dwarf the creator fee.

Keep the percentage so cheap campaigns stay cheap. Cap the extra in mutez so expensive campaigns cannot explode.

**Cap source:** `redeem_fee_default` (same storage, no new field). Raising/lowering the default-fee path also raises/lowers the paid-path ceiling.

```text
F = 0  → expected = redeem_fee_default
F > 0  → expected = (Q × F) + min(% × F, redeem_fee_default)
```

`% × F` stays `floor(F * redeem_platform_surcharge_per_thousand / 1000)`, once per call (not × Q).

Example with seed **20%** and default **5 TEZ**:

| Creator fee F | Uncapped 20% | Capped surcharge | Collector Q=1 |
|---|---|---|---|
| 1 | 0.2 | 0.2 | 1.2 |
| 5 | 1 | 1 | 6 |
| 25 | 5 | 5 | 30 |
| 50 | 10 | **5** | **55** |

At 50%, uncapped extra is still too high in high-fee campaigns. §11 keeps the percent model but enforces on-chain bounds (25% max input + mutez cap).

### Contract / config

| Item | §10 (KT1RPw...) | §11 (KT1UCkH...) |
|---|---|---|
| `redeem` surcharge | `% × F` only | `min(% × F, redeem_fee_default)` |
| `set_redeem_platform_surcharge` | `<= 1000` (100%) | **`<= 250` (25%)** |
| `REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND` | 200 | 200 (unchanged seed) |
| `REDEEM_FEE_DEFAULT` | `sp.mutez(500_000)` (0.5) | **`sp.mutez(5_000_000)` (5 TEZ)** |
| `PLATFORM_FEE` | `sp.mutez(500_000)` (0.5) | **`sp.mutez(5_000_000)` (5 TEZ)** |

`set_redeem_fee_default` stays the single knob for both the F=0 charge and the F>0 mutez cap.

Shadownet deployment completed on 2026-09-16:

- Origination operation: `opYvUB8SS9qS6xpB66238WX6JGZy8ScjssgkxbN3DZQrWGM9Dko`
- Factory address: `KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR`
- Explorer: [https://shadownet.tzkt.io/KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR](https://shadownet.tzkt.io/KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR)

Redeploy note: campaigns on prior KT1 contracts are not migrated.

### App

- `computeRedeemAmountBreakdown` / `computeRedeemAmountMutez` must apply the same `min`.
- Admin: reject surcharge input above 25%; show that the mutez cap equals the current default fee.
- Wizard review: drop formula-heavy collector sentence; keep creator fee and concrete total examples.

### Tests added in this pass

- Surcharge `% × F` below default keeps the percent amount.
- Surcharge `% × F` above default is capped by `redeem_fee_default`.
- `set_redeem_platform_surcharge(251)` fails (`INVALID_PERCENT`).

### Remaining before production switch

1. Full E2E pass on `KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR` (create, burn, redeem, revenue/API).
2. Point runtime env (`NEXT_PUBLIC_FACTORY_ADDRESS`) to `KT1UCkH7vrZSVrGBDWye5a1Z9NbtHKyqxsqR`.
3. Replace stale KT1 references in docs/guides still pinned to older test deployments.

---

## 12. Create-time custom fee floor (branch hardening)

**Status:** Implemented in branch, not deployed.

### Why

Without a floor, any `F > 0` bypasses the `F = 0` default-fee path. That allows dust custom fees (for example `0.001 tez`) to avoid the default fee and make redeems effectively near-free.

### Rule

At campaign creation (`create_and_deposit`), `redeem_fee` must satisfy:

```text
redeem_fee == 0  OR  redeem_fee >= redeem_fee_default
```

Otherwise the call fails with `REDEEM_FEE_BELOW_DEFAULT`.

### Effects

- Keeps existing Model B redeem math untouched.
- Binds the custom-fee floor to the same admin knob (`set_redeem_fee_default`).
- If admin sets default fee to 5 tez, creators can choose either:
  - `F = 0` (default-fee path), or
  - `F >= 5 tez` (custom-fee path).

### Tests

`contracts/tests/test_factory.py` now includes:

- `test_create_redeem_fee_must_be_zero_or_at_least_default` (accepts `0` and `== default`, rejects `0.001 tez`).
- Updated surcharge tests to use `F = default` when `redeem_fee_default = 5 tez`.

---

*Burn-to-Redeem Tezos documentation · 2026-11-04*
