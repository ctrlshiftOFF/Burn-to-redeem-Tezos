# Architecture decision records

Canonical ADRs for Burn-to-Redeem Tezos. Source: [documentation-and-roadmap-consolidation.md](documentation-and-roadmap-consolidation.md) §12 (closed 2026-07-17).

**Quick links:** [ADR-001](#adr-001) · [ADR-002](#adr-002) · [ADR-003](#adr-003) · [ADR-004](#adr-004) · [ADR-005](#adr-005) · [ADR-006](#adr-006) · [D-IDs](#d-ids)

---

## ADR-001

**On-chain campaign source of truth**

**Status:** Accepted  
**Context:** Campaign burn rules, rewards, and eligibility must not depend on a central app database.  
**Decision:** Factory contract is the sole source of truth for campaign state and burn/redeem logic.  
**Consequences:** No Supabase `campaigns` table; app reads via Taquito views and entrypoints.

---

## ADR-002

**On-chain slug for shareable URLs**

**Status:** Accepted  
**Context:** Human-friendly links without an app DB.  
**Decision:** Store `name`, `slug_base`, `slug`, and `slug_index` on-chain; URLs `/burn/{slug}` with numeric id fallback.  
**Consequences:** New factory deploy required; spec in [campaign-name-slug.md](../updates/campaign-name-slug.md).

---

## ADR-003

**Minimal off-chain read database for leaderboard**

**Status:** Deferred (2026-07-17)  
**Context:** `redeem_credits` big_map is not enumerable; lifetime credits earned is not stored on-chain. Ranking is a product priority, but DipDup / custom worker infra is premature before FA2 credits.  
**Decision:** Do **not** build DipDup or a custom indexer for leaderboard v1. Ship leaderboard v1 as Path 1 (candidate addresses + batch RPC / TzKT operation history), **per-campaign only**. Revisit a minimal derived DB only if ranking is needed before FA2 and TzKT is insufficient.  
**Consequences:** No indexer infra in Horizon B by default; see [leaderboard.md](../updates/leaderboard.md). Not the same as rejected Supabase product DB.

---

## ADR-004

**TzKT as read-only indexer**

**Status:** Accepted (preferred path, 2026-07-17)  
**Context:** Reduces need for custom DB when data is exposed by public indexers.  
**Decision:** Prefer TzKT APIs for operation history and (after FA2 credits) token balances before building custom indexers.  
**Consequences:** Dependency on TzKT availability; network-specific endpoints (mainnet vs Shadownet). Full balance leaderboards expected after Horizon C (FA2 credits).

---

## ADR-005

**UI component and route naming**

**Status:** Accepted  
**Decision:** `CampaignInterface` is the canonical burn/redeem shell; `/campaigns` is the canonical creator dashboard; `/my-campaigns` redirects.  
**Consequences:** Do not document `BurnRedeemInterface` or simulation flows as current product.

---

## ADR-006

**Simulation mode removed**

**Status:** Accepted  
**Context:** Production review Session 03 removed `simulation-scheme.ts` and the localStorage simulation path.  
**Decision:** Home `/` is landing/attract or preview only; real flow is `/burn/[campaign_id]` and `/create/preview`.  
**Consequences:** As-built docs must not describe Simulate → localStorage → home.

---

## D-IDs

**Related product decisions**

| ID | Topic | Decision |
|----|--------|----------|
| D-01 | App DB for campaigns | Rejected — on-chain only |
| D-02 | Friendly URLs | On-chain slug (ADR-002) |
| D-08 | Leaderboard data layer | Defer indexer; scope **undecided for v1** (global platform under review — D-18) |
| D-10 | Page-view analytics | Skip until post–release gate |
| D-11 | Ecosystem roadmap doc | Do not create until token scope commits |
| D-12 | `total_credits_earned` | Events / indexer only — not on-chain now |
| D-13 | Old Supabase roadmap | Rewrite + mark Rejected (do not delete) |
| D-14 | Audit reconciliation | Required before mainnet |
| D-15 | A6 burn credit-label polish | **Deferred** to post-production update ([v1-production-scope.md](../updates/v1-production-scope.md)) |
| D-16 | B4 campaign revenue analytics | **Required** for v1 production |
| D-17 | v1 build order | **B4 → A5 → A3**; analytics before mobile shell |
| D-18 | Leaderboard v1 scope | **Undecided**; global platform rank (participants + creators) under review — do not ship per-campaign draft without decision |

Full tables: [documentation-and-roadmap-consolidation.md](documentation-and-roadmap-consolidation.md) §3 and §16.

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
