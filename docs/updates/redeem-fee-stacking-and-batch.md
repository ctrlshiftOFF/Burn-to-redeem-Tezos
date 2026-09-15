# Redeem fee model: creator fee + platform surcharge

**Status:** In progress — **contract/config branch coded, not deployed** (UI follow-up still open)  
**Scope:** Next pass = Factory `redeem` / `create_and_deposit` + `contracts/deploy/config.py` (§10). App (wizard, redeem panel, admin, TzKT analytics) is follow-up, not this pass.  
**Depends on:** `contracts/src/factory.py` `redeem` entrypoint, `contracts/deploy/config.py` fee constants  
**Related:** [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md), [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3–§4, [campaign-revenue-analytics.md](campaign-revenue-analytics.md)  
**ADR / decisions:** [D-20](../architecture/decisions.md#d-ids)  
**Last updated:** 2026-09-15

This document records the reasoning behind a pricing-model decision for the redeem fee, worked out interactively (numeric scenarios, not just a conclusion). §10 now reflects the test branch implementation plan (not deployed yet).

---

## 1. Problem

Two separate issues came up together while thinking about a "batch redeem" discount:

1. **The redeem fee is charged once per transaction, not per unit.** `redeem({ campaign_id, quantity })` charges `campaign.redeem_fee` regardless of `quantity` (1–20). A user redeeming 5 units in one call pays the same fee as redeeming 1. This already exists in the shipped contract and UI (`BATCH` control in the redeem panel) — it is not a new feature, but its economics were never modeled.
2. **The current fee split creates a perverse incentive for the platform.** When a creator sets `redeem_fee = 0`, the app charges `redeem_fee_default` split **community / platform only** (no creator cut). When a creator sets a custom fee, that fee is split **creator / community / platform** — but the platform's cut of a custom fee (`REDEEM_SPLIT_PLATFORM_PER_THOUSAND = 50`, i.e. 5%) is much smaller than its cut of the default (`REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND` leaves the rest, effectively ~80%, to the platform). Modeled at scale (§4), **the platform earns more when creators charge nothing than when they monetize** — an incentive that works against the product's own goal of creators earning from their campaigns.

Both are pricing-model questions. This doc settles the fee **shape** and keeps amounts admin-configurable. §4–§5 tables remain sensitivity scenarios.

---

## 2. Assumptions used throughout

§4–§5 mutez are illustrative except where §6 / §10 name a seed. **1 tez = 1,000,000 mutez** (`sp.mutez(500_000)` is 0.5 tez, not 5; 5 tez is `sp.mutez(5_000_000)`).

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
             where surcharge(F) = floor(F × platform_surcharge_per_thousand / 1000)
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

- `REDEEM_FEE_DEFAULT` unchanged seed at `sp.mutez(500_000)` (0.5 tez); admin controls it with `set_redeem_fee_default`.
- New `REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND = 200` (20% of creator fee, once per tx).
- `REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND` and `REDEEM_SPLIT_*` keep existing seeds.
- `PLATFORM_FEE` (campaign creation) is not part of this change.

---

## 7. Batch rule (accepted)

Issue 1 from §1 is settled by quantity multiplying creator fee.

- `F = 0`: collector pays default fee once, regardless of quantity.
- `F > 0`: collector pays `quantity × F`, plus one surcharge computed from `F`.
- Surcharge does not multiply by quantity (one platform checkout per call).
- Hard ceiling `MAX_REDEEM_QUANTITY_HARD_CAP = 20` stays a scalability allowance.

---

## 8. Out of this contract pass

- App copy polishing around naming (“minimum” vs default fee + surcharge explanation), plus full UX review in wizard/redeem views.
- `PLATFORM_FEE` / creation-fee mutez.
- Renaming storage keys (`redeem_fee_default` → `redeem_toll`, drop `uses_custom_redeem_fee`) — keep names, change meaning (§10).
- Per-unit toll and discount-curve alternatives (this pass uses surcharge model).

---

## 9. Related documents

| Document | Role |
|---|---|
| [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md) | Original fee/donation design options — predates this stacking decision |
| [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3, §4 | Current `redeem` fee behavior (Model A, as shipped) |
| [decisions.md](../architecture/decisions.md#d-ids) | D-20 |
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | Reads redeem fee flows via TzKT — will need updating once stacking ships |

---

## 10. Contract + config changes (implemented on test branch, not deployed)

Redeploy required. Existing campaigns are not migrated in place.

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

### 10.6 App follow-up (not deployed yet)

Contract changes were mirrored in app-side amount calculation and admin controls on this branch. UI copy now separates creator-facing config (creator fee per unit, default fee fallback, surcharge) from collector-facing checkout (total redeem cost), but a network deploy + full E2E pass is still pending before switching KT1 in production flows.

---

*Burn-to-Redeem Tezos documentation · 2026-09-15*
