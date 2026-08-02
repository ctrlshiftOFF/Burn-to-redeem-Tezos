# Redeem fee model: stacked toll + creator fee (and the open batch question)

**Status:** Accepted direction (pricing model) — **batch pricing still open**  
**Scope:** Contract (`redeem` fee computation) + wizard UI (fee input) + campaign page (price display); no work started  
**Depends on:** `contracts/src/factory.py` `redeem` entrypoint, `contracts/deploy/config.py` fee constants  
**Related:** [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md), [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3–§4, [campaign-revenue-analytics.md](campaign-revenue-analytics.md)  
**ADR / decisions:** [D-20](../architecture/decisions.md#d-ids)  
**Last updated:** 2026-08-02

This document records the reasoning behind a pricing-model decision for the redeem fee, worked out interactively (numeric scenarios, not just a conclusion), so the "why" survives even though nothing has shipped yet. **No contract change has been made.** Shadownet has no real users yet, so this is the right time to settle the shape of the model before implementing it.

---

## 1. Problem

Two separate issues came up together while thinking about a "batch redeem" discount:

1. **The redeem fee is charged once per transaction, not per unit.** `redeem({ campaign_id, quantity })` charges `campaign.redeem_fee` regardless of `quantity` (1–20). A user redeeming 5 units in one call pays the same fee as redeeming 1. This already exists in the shipped contract and UI (`BATCH` control in the redeem panel) — it is not a new feature, but its economics were never modeled.
2. **The current fee split creates a perverse incentive for the platform.** When a creator sets `redeem_fee = 0`, the app charges `redeem_fee_default` split **community / platform only** (no creator cut). When a creator sets a custom fee, that fee is split **creator / community / platform** — but the platform's cut of a custom fee (`REDEEM_SPLIT_PLATFORM_PER_THOUSAND = 50`, i.e. 5%) is much smaller than its cut of the default (`REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND` leaves the rest, effectively ~80%, to the platform). Modeled at scale (§4), **the platform earns more when creators charge nothing than when they monetize** — an incentive that works against the product's own goal of creators earning from their campaigns.

Both issues are pricing-model questions, not implementation questions. This doc settles the model; batch pricing (item 1) is **not** settled yet — see §6.

---

## 2. Assumptions used throughout

These are illustrative, not final production values — chosen to make the arithmetic easy to follow and to match this project's actual expected scale.

| Assumption | Value | Why |
|---|---|---|
| Redeems per campaign | 50 (campaign total, not per user) | Small artist community; **rule of thumb: one redeem per collector**, not per-user batching |
| Campaigns per month | 5–10 | Realistic near-term volume |
| Creation fee | 5 XTZ, 100% to platform | Matches the existing `platform_fee` mechanic |
| Quote | 1 XTZ = $0.20 | Round number for USD framing |
| Custom-fee split | 75% creator / 20% community / 5% platform | Matches `contracts/deploy/config.py` today |
| Default-fee split | 20% community / 80% platform | Matches `contracts/deploy/config.py` today (no creator cut) |

---

## 3. Two models compared

### Model A — "either/or" (today's contract behavior)

- Creator sets `redeem_fee = 0` → charge only `redeem_fee_default`, split community/platform.
- Creator sets `redeem_fee > 0` → charge only that value, split creator/community/platform.
- **These never combine.** The default never applies when a creator charges something.

### Model B — "stacked toll + fee"

- **Every** redeem always charges a fixed toll (community/platform split), regardless of what the creator does.
- If the creator also sets a fee, it is charged **on top**, split creator/community/platform as today.
- Total paid by the collector when a creator charges = toll + creator fee.

---

## 4. Scenario tables

### 4.1 Toll = 5 XTZ (50/50), creator fee 0 vs 5 XTZ, 50 redeems/campaign

| | Model A (fee = 0) | Model A (fee = 5) | Model B (fee = 0, toll only) | Model B (fee = 5, toll + fee) |
|---|---|---|---|---|
| Paid per redeem | 5 XTZ ($1.00) | 5 XTZ ($1.00) | 5 XTZ ($1.00) | **10 XTZ ($2.00)** |
| Campaign total (50) | $50.00 | $50.00 | $50.00 | **$100.00** |
| Creator (net) | $0 | $37.50 | $0 | $37.50 (same) |
| Community | $25.00 | $10.00 | $25.00 | $35.00 |
| Platform | $25.00 | $2.50 | $25.00 | $27.50 |

Observation: stacking doubles the collector's cost when a creator monetizes ($1 → $2/redeem) but **does not change the creator's take at all** — the entire extra revenue goes to community + platform. This is by design (the toll is not the creator's to share), but the collector-cost jump was judged too steep for this project's scale, so **toll = 5 XTZ was rejected in favor of a smaller toll.**

### 4.2 Toll = 2 XTZ (50/50) — the value carried forward

Repeating §4.1 with a 2 XTZ toll and creator fee swept from 1–15 XTZ (Model A, "either/or", 50 redeems, 5 XTZ creation fee to platform):

| Creator fee | Paid/redeem | Campaign total (50) | Creator net (−5 XTZ creation) | Community | Platform (+ creation) |
|---|---|---|---|---|---|
| 0 (toll 2) | 2 XTZ ($0.40) | $20.00 | **−$1.00** | $10.00 | **$11.00** |
| 1 | 1 XTZ ($0.20) | $10.00 | $6.50 | $2.00 | $1.50 |
| 5 | 5 XTZ ($1.00) | $50.00 | $36.50 | $10.00 | $3.50 |
| 10 | 10 XTZ ($2.00) | $100.00 | $74.00 | $20.00 | $6.00 |
| 15 | 15 XTZ ($3.00) | $150.00 | $111.50 | $30.00 | $8.50 |

**This is the perverse-incentive table.** Platform revenue at fee = 0 ($11.00) is higher than at *any* tested fee value up to 15 XTZ ($1.50–$8.50). A creator charging more never fully closes that gap in Model A, because the platform's cut of a custom fee (5%) is much smaller than its cut of the toll (50%).

### 4.3 Same sweep, Model B (toll 2 XTZ always + fee stacked)

| Creator fee | Paid/redeem | Campaign total (50) | Creator net | Community | Platform (+ creation) |
|---|---|---|---|---|---|
| 0 | 2 XTZ ($0.40) | $20.00 | −$1.00 | $10.00 | $11.00 |
| 1 | 3 XTZ ($0.60) | $30.00 | $6.50 | $12.00 | $11.50 |
| 5 | 7 XTZ ($1.40) | $70.00 | $36.50 | $20.00 | $13.50 |
| 10 | 12 XTZ ($2.40) | $120.00 | $74.00 | $30.00 | $16.00 |
| 15 | 17 XTZ ($3.40) | $170.00 | $111.50 | $40.00 | $18.50 |

Creator's net is **identical** to Model A at every fee value (the toll was never his to begin with). Platform and community now grow **with** creator monetization instead of falling.

---

## 5. Monthly view (why one campaign is not enough)

A single campaign can look fine in isolation and still hide a bad incentive at scale. Modeled at 5 and 10 campaigns/month, with three adoption mixes (toll 2 XTZ, fee 5 XTZ where charged, 5 XTZ creation, 50 redeems/campaign):

| Mix | Campaigns | Model A — Platform | Model A — Community | Model B — Platform | Model B — Community |
|---|---|---|---|---|---|
| 80% free / 20% paid | 5 | $47.50 | $50.00 | $57.50 | $60.00 |
| 50% / 50% | 5 | $36.25 | $50.00 | $61.25 | $75.00 |
| 20% free / 80% paid | 5 | $25.00 | $50.00 | $65.00 | $90.00 |
| 80% free / 20% paid | 10 | $95.00 | $100.00 | $115.00 | $120.00 |
| 50% / 50% | 10 | $72.50 | $100.00 | $122.50 | $150.00 |
| 20% free / 80% paid | 10 | $50.00 | $100.00 | $130.00 | $180.00 |

**The decisive pattern:** in Model A, platform revenue *falls* as adoption of paid campaigns rises (a "successful" month is a worse month for the platform). In Model B, platform and community revenue both *rise* with adoption. This is the core reason to choose Model B.

---

## 6. Decision

**Adopt the stacked model (Model B):** every redeem always charges the toll (community/platform, split TBD-but-tested-at-50/50); a creator's own fee, when set, is charged on top and keeps the existing creator/community/platform split. See [D-20](../architecture/decisions.md#d-ids).

**Not decided yet, deliberately:**

- Final toll value (2 XTZ was used for modeling; not committed as production value).
- Final split percentages for the toll and for the creator fee (75/20/5 kept as-is for now, not re-derived).
- Wizard guidance / suggested fee ranges for creators (numbers here suggest low-to-mid fees, e.g. 1–5 XTZ, are the sensible range for this project's current scale; double-digit fees looked disproportionate for a small, one-redeem-per-collector community).

---

## 7. Open problem this doesn't solve: batch pricing

The stacked-toll decision **does not by itself fix issue 1 from §1** — the redeem fee (toll, creator fee, or both once stacked) is still charged **once per call**, independent of `quantity`. Once stacking ships, the batch mechanic still lets a collector redeem many units in one transaction for the price of one, eroding revenue on all three sides (not just the creator's, as previously assumed) — the erosion is proportionally *larger* now that the toll is part of every redeem.

This was flagged mid-discussion and intentionally **not resolved** — options considered but left open:

- A per-quantity curve (base fee for the first unit + a smaller marginal fee for each additional unit in the same batch), which keeps the incentive to batch (cheaper than N separate calls) while making total revenue grow with volume instead of flattening to zero.
- Whether the curve should be decided by the platform (global, like `max_redeem_quantity` today) or by the creator (their own discount on their own fee slice) — leaning creator-controlled for the creator's slice, but the toll slice should probably not be discountable by the creator (it isn't his to give away).
- Whether a floor should exist so the toll's per-unit share never drops to zero even in large batches.
- All of the above should be re-modeled at realistic batch sizes once real usage data exists — this project's usual case is **one redeem per collector**, so large batches are the exception, not the design center, at least for now. The contract's hard ceiling (`MAX_REDEEM_QUANTITY_HARD_CAP = 20`) is a scalability allowance, not a sizing target.

**Do not implement batch pricing changes from this document alone.** This section exists so the next round of design starts from the stacked-toll baseline instead of re-deriving it.

---

## 8. Non-goals for this round

- No contract change yet. Shadownet has no real users, so there is no urgency to redeploy before the model (including batch pricing) is fully settled.
- No UI change yet (wizard fee input, campaign price display).
- No change to `contracts/deploy/config.py` constants.

---

## 9. Related documents

| Document | Role |
|---|---|
| [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md) | Original fee/donation design options — predates this stacking decision |
| [factory-spec.md](../architecture/contracts/factory-spec.md) §3.3, §4 | Current `redeem` fee behavior (Model A, as shipped) |
| [decisions.md](../architecture/decisions.md#d-ids) | D-20 |
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | Reads redeem fee flows via TzKT — will need updating once stacking ships |

---

*Burn-to-Redeem Tezos documentation · 2026-08-02*
