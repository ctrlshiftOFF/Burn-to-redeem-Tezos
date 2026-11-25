# Campaign revenue analytics (TzKT)

**Status:** In progress — app surfaces shipped; **manual Shadownet verification blocked** (see §14)  
**Scope:** App (API routes + creator UI + admin UI); no contract changes; no product DB  
**Depends on:** Factory deployed with `NEXT_PUBLIC_FACTORY_ADDRESS`; TzKT API for the active network; **distinct** platform / community / creator wallets for Method A sanity checks  
**Related:** Horizon **B4**; [v1-production-scope.md](v1-production-scope.md); [leaderboard.md](leaderboard.md) (shared TzKT patterns, later); [factory-spec.md](../architecture/contracts/factory-spec.md) §3.1, §3.3  
**ADR / decisions:** [ADR-004](../architecture/decisions.md#adr-004) (TzKT as read-only indexer); [D-10](../architecture/decisions.md#d-ids), [D-16](../architecture/decisions.md#d-ids)  
**Last updated:** 2026-07-20 (§14.2 RPC tip alignment)

Creators and platform admins need a **per-campaign revenue breakdown** in TEZ: how much went to **creator**, **community**, and **platform**, plus campaign health metrics (reward stock, redeem activity). Revenue is **not stored on-chain** as running totals; it is derived from Factory operations via **TzKT** (exact method) combined with live campaign fields from RPC views.

---

## 1. Problem

Today the app shows limited campaign stats:

| Surface | What exists | What is missing |
|---------|-------------|-----------------|
| **Creator** (`/campaigns` → “Your campaigns”) | `reward_balance`, `redeem_quantity_total`, lifecycle status | TEZ revenue earned; fee split breakdown; redeem tx count vs reward count |
| **Admin** (`/admin` → Campaigns tab) | Campaign config, balances, redeems | Per-campaign and aggregate TEZ revenue (creator / community / platform); creation fees |

The Factory **distributes TEZ immediately** on each `redeem` and `create_and_deposit`. Nothing accumulates in campaign storage. Without an indexer or TzKT queries, the UI cannot answer “how much did this campaign generate?”

**Non-goals for v1:**

- Page views, funnel, or off-chain product analytics ([D-10](../architecture/decisions.md#d-ids)).
- Supabase / SQL analytics tables (rejected Phase 3; see [implementation.md](../architecture/roadmap/implementation.md)).
- On-chain counters (`total_creator_tez`, etc.) — avoids contract redeploy; historical data still needs TzKT anyway.
- Reward token (FA2) valuation in TEZ — only **TEZ fee flows** are in scope.

---

## 2. Goals

| Goal | Approach |
|------|----------|
| Full TEZ revenue per campaign | Sum redeem fees and split into creator / community / platform |
| Include platform creation fee | Attribute `platform_fee` from each `create_and_deposit` to the campaign |
| Accurate redeem counting | Count **redeem transactions** via TzKT, not `redeem_quantity_total` alone |
| Creator transparency | Show all three destinations; highlight creator share |
| Admin oversight | Same per-campaign metrics + optional totals across campaigns |
| No product DB | TzKT + RPC views only (ADR-004) |
| Network-aware | Shadownet vs mainnet TzKT base URL derived from `NEXT_PUBLIC_TEZOS_RPC_URL` |

---

## 3. On-chain revenue model (source of truth)

All numbers ultimately come from Factory entrypoints. The app **derives** aggregates; the chain **executes** splits.

### 3.1 Creation fee (once per campaign)

| Field | Source |
|-------|--------|
| Entrypoint | `create_and_deposit(params)` |
| Amount | `sp.amount == platform_fee` (exact) |
| Destination | **100%** → `platform_wallet` |
| Campaign link | Event `CampaignCreated` includes `campaign_id` |

This fee is **platform revenue only**. The creator pays it when launching the campaign.

### 3.2 Redeem fee (per redeem **transaction**)

| Field | Source |
|-------|--------|
| Entrypoint | `redeem({ campaign_id, quantity })` |
| Amount | `sp.amount == campaign.redeem_fee` (exact, **once per call**) |
| `quantity` | Batch size (1–20); does **not** multiply the TEZ fee |

**Split logic** (`contracts/src/factory.py`; field names per [ADR-007](../architecture/decisions.md#adr-007)):

| Condition | Community | Creator | Platform |
|-----------|-----------|---------|----------|
| `uses_custom_redeem_fee == true` (`redeem_fee > 0` at create) | `redeem_split_community_per_thousand` | `redeem_split_creator_per_thousand` | `redeem_split_platform_per_thousand` + **remainder** |
| `uses_custom_redeem_fee == false` (`redeem_fee == 0` at create → platform min used) | `redeem_min_fee_community_per_thousand` | **0** | remainder |

Remainder from integer `sp.split_tokens` rounding is sent to **platform**.

**Views used for split policy (current values):**

- `get_redeem_fee_split()` → `{ community, creator, platform }` per thousand (custom fee)
- `get_redeem_min_fee_split()` → community per thousand when creator chose 0
- Per campaign: `redeem_fee`, `uses_custom_redeem_fee` from `get_campaign(campaign_id)`

**App mapping:** `factory.ts` exposes `creatorGetsSplit` ← `uses_custom_redeem_fee` and `total_redeems` ← `redeem_quantity_total` (TS names kept for UI compatibility).

### 3.3 What is **not** revenue

| Metric | Meaning |
|--------|---------|
| `reward_balance` | Remaining **reward FA2** stock in Factory custody |
| `redeem_quantity_total` | Count of **reward editions** redeemed (sum of `quantity` over time) |
| Burn activity | No TEZ fee to creator/platform from burns in current Factory |

---

## 4. Metrics to expose

### 4.1 Per-campaign payload

| Key | Label (UI) | Source | Notes |
|-----|------------|--------|-------|
| `campaignId` | — | path param | Numeric id |
| `rewardBalance` | Campaign balance | `get_campaign` → `reward_balance` | Reward editions left |
| `totalRedeems` | Total redeems | `get_campaign` → `redeem_quantity_total` | App field `total_redeems` |
| `redeemTxCount` | Redeem transactions | TzKT | Number of `redeem` ops for this `campaign_id` |
| `rewardsRedeemed` | Rewards redeemed (indexed) | TzKT | Sum of `quantity` from redeem params (sanity check vs `redeem_quantity_total`) |
| `redeemFeeMutez` | Redeem fee | `get_campaign` → `redeem_fee` | Per tx |
| `creatorGetsSplit` | Custom fee split active | `get_campaign` → `uses_custom_redeem_fee` | App boolean name |
| `fees.totalMutez` | Total redeem fees collected | TzKT | Sum of `amount` on redeem txs |
| `fees.creatorMutez` | → Creator | TzKT (preferred) or split formula | To campaign `creator` address |
| `fees.communityMutez` | → Community | TzKT (preferred) or split formula | To `community_wallet` |
| `fees.platformMutez` | → Platform | TzKT (preferred) or split formula | To `platform_wallet` incl. rounding |
| `creationFeeMutez` | Creation fee (platform) | TzKT | `create_and_deposit` amount for this campaign. Admin only; hidden on the creator dashboard |
| `redeemSeries` | Redeems over time | TzKT `timestamp` + `quantity` | UTC day buckets from the first redeem through today. Empty when none |
| `lifecycleStatus` | Status | `getCampaignLifecycleStatus` | live / closed / etc. |

All TEZ fields are in **mutez** in the API; UI formats with `formatTezLabelFromMutez`.

### 4.2 Creator UI (`/campaigns` → Your campaigns)

Add a **Status** button (dropdown, same interaction pattern as **Close campaign**) on each `CreatorCampaignRow`, next to **Open** / **Close campaign**.

The card row keeps the lifecycle badge. The fee is fixed on the panel header line (`Status — {name}`): `Default · {redeem_fee_default} per tx` when `redeem_fee` is 0, or `Custom · {redeem_fee} per redeem` when the creator set a fee. The default amount is the factory value, read once for the list.

**Dashboard (Status panel):**

```text
Status — {campaign name}          Default · {fee} per tx
────────────────────────────────────
Rewards left              {rewardBalance}
Rewards redeemed          {totalRedeems}
Redeem transactions       {redeemTxCount}

Revenue
  Total collected         {fees.total} TEZ
  You                     {fees.creator} TEZ
  Community               {fees.community} TEZ
  Platform                {fees.platform} TEZ

Redeems over time
  [daily quantity bars, or "No redeems yet."]
────────────────────────────────────
```

- Load revenue on panel open (lazy fetch) to avoid N× TzKT calls on page load.
- Platform fee schedule, collector-cost quote, creation fee, and the default-path hint stay off this dashboard. Creation fee remains on admin.
- Stacking: apply `relative z-30` on the row when the panel is open (same fix as Close campaign menu).

### 4.3 Admin UI (`/admin` → Campaigns)

Extend the campaigns table (or add a **Revenue** sub-panel) with columns:

| Column | Field |
|--------|-------|
| Redeem txs | `redeemTxCount` |
| Fees total | `fees.totalMutez` |
| Creator | `fees.creatorMutez` |
| Community | `fees.communityMutez` |
| Platform (redeem) | `fees.platformMutez` |
| Create fee | `creationFeeMutez` |

**Footer or overview row:** sums across visible / all campaigns.

Optional later: dedicated `/admin/revenue` tab with charts — out of scope for v1 unless needed.

---

## 5. TzKT integration

### 5.1 API base URL

Mirror [explorer-url.ts](../../src/lib/explorer-url.ts):

| Network | TzKT API base |
|---------|----------------|
| Shadownet (`NEXT_PUBLIC_TEZOS_RPC_URL` contains `shadownet`) | `https://api.shadownet.tzkt.io` |
| Mainnet (default) | `https://api.tzkt.io` |

New helper: `src/lib/tzkt-endpoint.ts` → `getTzktApiBaseUrl()`.

### 5.2 Redeem operations

**List transactions:**

```http
GET /v1/operations/transactions
  ?target={FACTORY_ADDRESS}
  &entrypoint=redeem
  &status=applied
  &limit=10000
```

Paginate with `offset` until empty (campaigns with very high volume are rare on testnet; document limit).

**Filter by campaign:** parse `parameter` JSON for each op:

```json
{ "campaign_id": 1, "quantity": 3 }
```

Michelson JSON shape may use `int` strings; normalize to number.

**Per-op fields:**

| TzKT field | Use |
|------------|-----|
| `amount` | Fee paid (mutez) — equals `campaign.redeem_fee` at time of call |
| `parameter.quantity` | Rewards in this tx |
| `hash` / `id` | Dedup and internal-transfer lookup |

### 5.3 Creation operations

**List:**

```http
GET /v1/operations/transactions
  ?target={FACTORY_ADDRESS}
  &entrypoint=create_and_deposit
  &status=applied
```

**Link to `campaign_id`:**

1. **Preferred:** TzKT big_map updates or contract events for tag `CampaignCreated` with `campaign_id`.
2. **Fallback:** correlate by operation order and `get_next_campaign_id` at block time, or match creator + timestamp — fragile; avoid if events are available.

For Shadownet Factory, verify event indexing on the deployed KT1 before relying on path 1.

### 5.4 Revenue calculation methods

#### Method A — Internal transfers (recommended, exact)

For each redeem operation (by `hash` or grouped `id`):

1. Fetch related operations in the same group (TzKT groups internal `transaction` ops).
2. Sum mutez sent **from Factory** to:
   - `campaign.creator` → creator bucket
   - `community_wallet` → community bucket
   - `platform_wallet` → platform bucket

Sum across all redeem ops for the campaign.

**Pros:** Matches actual payouts; immune to later `set_redeem_fee_split` admin changes.  
**Cons:** Extra API calls per op or batch; need wallet addresses from Factory storage.

#### Method B — Split formula (fallback)

For each redeem op:

```text
fee = op.amount
if campaign.uses_custom_redeem_fee:
  creator  += split_tokens(fee, redeem_split_creator_per_thousand, 1000)
  community += split_tokens(fee, redeem_split_community_per_thousand, 1000)
  platform += fee - creator_part - community_part  // includes remainder
else:
  community += split_tokens(fee, redeem_min_fee_community_per_thousand, 1000)
  platform  += fee - community_part
```

Use **current** global split from views at query time.

**Pros:** Fewer TzKT calls.  
**Cons:** Wrong if admin changed split mid-campaign. Label as estimate if Method B is used.

**v1 decision:** implement **Method A**; keep Method B as unit-test reference only.

### 5.5 Creation fee attribution

For each `create_and_deposit` linked to `campaign_id`:

```text
creationFeeMutez = op.amount   // equals platform_fee at create time
```

All creation fees count toward **platform** revenue only (not split).

---

## 6. App architecture

### 6.1 New modules

| File | Responsibility |
|------|----------------|
| `src/lib/tzkt-endpoint.ts` | Network-specific TzKT API base URL |
| `src/lib/campaign-revenue.ts` | Fetch + aggregate TzKT ops; combine with campaign + wallet addresses |
| `src/lib/campaign-revenue.test.ts` | Split math, parameter parsing, aggregation edge cases |
| `src/app/api/campaigns/[id]/revenue/route.ts` | Public read API per campaign |
| `src/app/api/admin/revenue/route.ts` | Optional: all campaigns + totals (admin-gated client-side or same public data) |

### 6.2 API: `GET /api/campaigns/[id]/revenue`

**Response shape:**

```typescript
interface CampaignRevenueResponse {
  campaignId: number
  rewardBalance: number
  totalRedeems: number
  redeemTxCount: number
  rewardsRedeemed: number
  redeemFeeMutez: number
  creatorGetsSplit: boolean
  fees: {
    totalMutez: number
    creatorMutez: number
    communityMutez: number
    platformMutez: number
  }
  creationFeeMutez: number
  source: 'tzkt'
  computedAt: string // ISO timestamp
}
```

**Server-side steps:**

1. Validate `campaignId` (non-negative integer).
2. Read campaign via Taquito/RPC (`get_campaign`) — 404 if missing.
3. Read `community_wallet`, `platform_wallet` from Factory storage.
4. Query TzKT for redeem + create ops; filter by `campaign_id`.
5. Aggregate with Method A.
6. Return JSON with cache headers.

**Protection:** reuse `checkRateLimit`, `getCachedJson` / `setCachedJson` from [api-protection.ts](../../src/lib/api-protection.ts). Suggested TTL: **60s** (revenue changes slowly vs burns).

### 6.3 Caching and rate limits

| Setting | Value | Rationale |
|---------|-------|-----------|
| Cache TTL | 60s | Reduces TzKT load when opening Status repeatedly |
| Rate limit | 30 req/min per IP per route | Similar to wallet tokens API |
| Pagination | Server-side only | Client receives aggregated result |

### 6.4 Client integration

| Component | Change |
|-----------|--------|
| `CreatorCampaignRow` | Add **Status** button + dropdown; `fetch(/api/campaigns/${id}/revenue)` on open |
| `admin-campaigns-tab.tsx` | Optional columns or expandable row with same API |
| Loading / error | Spinner in dropdown; “Revenue unavailable” if TzKT down |

---

## 7. Edge cases and validation

| Case | Expected behaviour |
|------|-------------------|
| `redeem_fee == 0` at create | Campaign uses `redeem_fee_default`; `creatorGetsSplit = false` → creator TEZ = 0 |
| `quantity > 1` in one redeem | 1 tx, 1 fee; `redeem_quantity_total` increases by `quantity` |
| Campaign with zero redeems | All fee fields `0`; show activity zeros |
| TzKT unavailable | API 502; UI shows error, on-chain balance/redeems still from row data |
| Old Factory address | Only ops against `NEXT_PUBLIC_FACTORY_ADDRESS` count |
| `rewardsRedeemed` ≠ `redeem_quantity_total` | Log warning in dev; display on-chain `redeem_quantity_total` as authoritative for rewards |
| Admin changed `community_wallet` | Method A uses addresses **at query time** for bucket labels; historical txs used old addresses — totals still correct if summing by actual transfer targets per op |
| Rounding | Internal transfers match contract; formula fallback may differ by a few mutez |

---

## 8. Security and privacy

- Revenue data is **public on-chain**; no wallet signature required to read.
- API does not expose private keys or admin actions.
- Rate limiting prevents TzKT abuse via the app proxy.
- Creator dropdown only shown on **Your campaigns** (wallet-filtered list); API remains public per `campaign_id` (same as `get_campaign`).

---

## 9. Phasing

| Step | Deliverable | DB | Contract |
|------|-------------|-----|----------|
| 1 | `tzkt-endpoint.ts` + `campaign-revenue.ts` (redeem aggregation, Method A) | None | None |
| 2 | `GET /api/campaigns/[id]/revenue` + tests | None | None |
| 3 | Creator **Status** dropdown on `/campaigns` | None | None |
| 4 | Admin revenue columns / totals | None | None |
| 5 | Creation fee attribution via `CampaignCreated` / big_map | None | None |
| 6 | Shared TzKT client for [leaderboard.md](leaderboard.md) B1 | None | None |

---

## 10. Testing

| Layer | Cases |
|-------|-------|
| Unit | Parse TzKT `parameter` shapes; split formula (reference); sum empty list |
| Integration | Mock TzKT responses; one campaign with known redeem ops on Shadownet |
| Manual | Create campaign → redeem with fee → open Status → verify TEZ matches TzKT explorer internal transfers |

**Reference network:** Shadownet Factory `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (2026-07-28; see [phase-1.md](../architecture/roadmap/phase-1.md)).

---

## 11. Checklist

- [x] `src/lib/tzkt-endpoint.ts`
- [x] `src/lib/campaign-revenue.ts` (redeem ops, Method A transfers)
- [x] `src/lib/campaign-revenue.test.ts`
- [x] `GET /api/campaigns/[id]/revenue`
- [x] Creation fee attribution (`create_and_deposit` + `campaign_id`) via ordered create operations fallback
- [x] Creator **Status** dropdown (`campaigns-page-content.tsx`)
- [x] Admin revenue columns (`admin-campaigns-tab.tsx` + `/api/admin/revenue`)
- [ ] Document TzKT dependency in [environment-variables.md](../reference/environment-variables.md) if needed
- [ ] Fix / guard overlapping wallet addresses in Method A aggregation (§14.1)
- [ ] Manual verify on Shadownet (§14.2) — **blocked** until app/Temple use a live tip and Method A wallets are distinct

---

## 12. Future extensions (out of scope)

| Item | Notes |
|------|-------|
| Export CSV / JSON for creators | Download revenue report |
| Time-range filters | “Last 7 days” — requires indexing by block time |
| Platform-wide dashboard | Sum all campaigns; chart over time |
| Event-enriched contract | Emit fee breakdown on `Redeemed` — needs redeploy; simplifies indexers |
| FA2 reward value in TEZ | Marketplace pricing; not fee revenue |

---

## 13. Related documents

- [factory-spec.md](../architecture/contracts/factory-spec.md) — entrypoints and fee rules
- [factory-fees-donation.md](../architecture/contracts/factory-fees-donation.md) — platform fee history
- [implementation.md](../architecture/roadmap/implementation.md) — Horizon B4
- [decisions.md](../architecture/decisions.md#adr-004) — ADR-004
- [leaderboard.md](leaderboard.md) — sibling TzKT read feature
- [deploy-shadownet.md](../guides/deploy-shadownet.md) — network / RPC

---

## 14. Open blockers (as of 2026-07-20)

B4 **code** for Status / admin revenue is in the repo, but end-to-end verification did **not** finish. Two blockers remain:

### 14.1 Overlapping wallets double-count Method A buckets

**Symptom (observed on Shadownet test deploy):** Status UI showed the same TEZ in more than one bucket (e.g. creator and community both ≈ full fee, platform ≈ 0), instead of the expected split (e.g. 750 / 200 / 50 per thousand).

**Root cause (historical test deploy):**

1. Older `contracts/deploy/config.py` set **`PLATFORM_WALLET` and `COMMUNITY_WALLET` to the same address** (`tz1Kpg…`).
2. Campaigns created with that deployer often make **creator = platform** (and previously = community).
3. Method A in `campaign-revenue.ts` looks up `byTarget[creator]` and `byTarget[community]` independently. When keys collide, the **same mutez is counted twice**; platform is then computed as remainder and collapses toward 0.

**Config update (2026-07-22):** `COMMUNITY_WALLET` is now `tz1QzK1JPjRFb1conHLuXBKaotcuGdA1f9kq` (platform stays `tz1Kpg…`). Takes effect on the **next Factory originate**. Creator still often equals platform when the same wallet creates campaigns — Method A can still double-count creator vs platform until verification uses a distinct creator.

**Not a contract bug** — on-chain split is fine. It is an aggregation / test-config issue.

**Resume when unblocked:**

- Redeploy Factory with the updated config; verify with a **distinct creator** wallet when possible.
- Optionally harden Method A: detect overlapping roles and attribute once (or surface a UI warning: “roles share an address — split display ambiguous”).
- Add a unit test for overlapping wallet keys.

### 14.2 Shadownet public RPC lag (chain may still advance)

**Symptom (2026-07-17 → 2026-07-20):** Wallet ops and factory redeploy timed out against a **stale Teztnets RPC head** (`rpc.shadownet.teztnets.com` stuck ~2026-07-17) while alternate tips (`rpc.tzkt.io/shadownet`, `tezos-shadownet.octez.io`) showed a live chain (`NetXsqzbfFenSTS`). Status.teztnets cards can also look “dead” while another public node is fine. `tezos-shadownet.octez.io` is usable from Node/scripts but often **CORS-blocked** in the browser.

**Effect on B4:** Cannot finish create → redeem → Status verify until app + Temple + scripts share a **live** Shadownet tip and wallets for Method A are distinct.

**Resume when unblocked:**

1. Check head on candidate RPCs (`…/chains/main/blocks/head/header`) — require recent `timestamp` and `chain_id` `NetXsqzbfFenSTS`. Prefer `https://rpc.tzkt.io/shadownet` for browser/Vercel when Teztnets lags; keep scripts on the same tip (or `octez.io` if CORS is irrelevant).
2. Align Temple custom Shadownet RPC with `NEXT_PUBLIC_TEZOS_RPC_URL` / `TEZOS_RPC_URL`.
3. Use distinct wallets; redeploy or `set_community_wallet` if needed.
4. Run §10 manual test: create → redeem → Status TEZ matches explorer internal transfers.
5. Only then mark B4 checklist “Manual verify on Shadownet” complete.

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
