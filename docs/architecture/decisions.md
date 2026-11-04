# Architecture decision records

Canonical ADRs for Burn-to-Redeem Tezos. Source: [documentation-and-roadmap-consolidation.md](documentation-and-roadmap-consolidation.md) §12 (closed 2026-07-17).

**Quick links:** [ADR-001](#adr-001) · [ADR-002](#adr-002) · [ADR-003](#adr-003) · [ADR-004](#adr-004) · [ADR-005](#adr-005) · [ADR-006](#adr-006) · [ADR-007](#adr-007) · [ADR-008](#adr-008) · [D-IDs](#d-ids)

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

## ADR-007

**Factory nomenclature standardization**

**Status:** Accepted (2026-07-17)
**Context:** Storage fields, entrypoints, parameters, and error messages had grown inconsistently (`redeems` vs `redeem_credits`, `total_redeems` vs `total_credits_outstanding`, `propose_admin`/`accept_admin` for a role that is really the `platform_wallet`, `creator_gets_split` describing a fee mode, `set_default_fee_split` vs the "minimum fee" it configures, `INVALID_MODE`/`NOT_ADMIN`). This hurt readability and made the contract harder to audit before mainnet.
**Decision:** Standardize on a domain-driven, consistent naming scheme, applied across the contract, tests, deploy config, app touchpoints, and reference docs:

- **Single privileged role** is `platform_wallet` (operator + treasury); there is no separate "admin". Two-step transfer is `propose_platform_wallet` / `accept_platform_wallet` with `pending_platform_wallet`; authorization error is `NOT_PLATFORM_WALLET` (with `NO_PENDING_PLATFORM_WALLET` / `NOT_PENDING_PLATFORM_WALLET`).
- **Per-user maps** are suffixed `_by_user`: `redeem_credits_by_user`, `redeem_quantity_by_user`.
- **Campaign counters** are explicit: `redeem_quantity_total`, `credits_outstanding`, and `uses_custom_redeem_fee` (a boolean describing the fee mode, not who receives it).
- **Fee configuration** is grouped: `redeem_split_{community,creator,platform}_per_thousand` (custom fee) and `redeem_min_fee_community_per_thousand` (minimum fee); entrypoint `set_redeem_min_fee_split` and view `get_redeem_min_fee_split`.
- **Batch params** are unified as `burn_items` (both `create_and_deposit` and `burn_batch`).
- **Withdraw modes** use named constants `WITHDRAW_TO_CREATOR` / `WITHDRAW_TO_COMMUNITY` / `WITHDRAW_TO_BURN`; invalid mode error is `INVALID_WITHDRAW_MODE`.

**Consequences:** Breaking change — a **factory redeploy is required** for these names to take effect on-chain. Source and app were updated to the new entrypoint/view/storage names (2026-07-17). **Shadownet redeployed 2026-07-28** as `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (also includes AR-1/AR-2 burn gates). Historical audit and production-review records are left unchanged as point-in-time evidence. See [factory-spec.md](contracts/factory-spec.md), [deploy-shadownet.md](../guides/deploy-shadownet.md).

---

## ADR-008

**Credits legacy, future FA2 persistence, and deferred token/airdrop**

**Status:** Suggested (2026-07-22)  
**Context:** We want past burns (including closed campaigns) to remain usable later for leaderboard “earned” ranking and a possible surprise platform-token airdrop, without shipping FA2 credits, staking, or a platform token in v1. Campaign close today already stops NFT redeem but does not clear `redeem_credits_by_user`. Lifetime earned is not stored on-chain (D-12); `TokensBurned` events carry `burner`, `campaign_id`, and `credits_earned`.  
**Decision:**
1. **No contract change required now** for this long-term path, beyond keeping current event/storage semantics.
2. **Durable participation record** = on-chain `TokensBurned` history (and leftover ledger balances if still present). Do not clear `redeem_credits_by_user` on close.
3. **Future airdrop eligibility (policy B, internal only)** = Σ `credits_earned` per wallet across eligible factory deployments, including dead campaigns. Do not market token/airdrop in product copy until launch.
4. **Future FA2 credits (Horizon C):** mint on `burn_batch`; consume FA2 on `redeem` (and later stake); **campaign close must not burn remaining FA2**. NFT redeem window may still expire independently of FA2 balance.
5. **Out of scope for this ADR:** implementing FA2, staking, token, or leaderboard UI. **RA-1 Strict** (`burn_batch` refuses when `per_address_max` redeem cap is already hit) is implemented separately — see hygiene backlog §9.

**Consequences:**
- v1 stays on the internal credits ledger; orphan credits after close remain in storage but are not redeemable for campaign NFTs.
- Airdrop/leaderboard “earned” can be rebuilt from TzKT/events later without an on-chain `total_credits_earned` map (D-12 unchanged).
- A later factory+FA2 deploy is required for persistent stakeable credits; pre-FA2 campaigns rely on events (+ optional wrap of live leftover balances).
- Related: D-11 (no ecosystem roadmap doc until token scope commits), D-12, D-19, ADR-003/004 (leaderboard/TzKT).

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
| D-14 | Audit reconciliation | Shadownet gate **closed**: [factory-pre-deploy-audit-2026-07-20.md](contracts/factory-pre-deploy-audit-2026-07-20.md) (F-1–F-5 fixed, deployed 2026-07-28 as `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`). **Mainnet still requires** a third-party audit before deploy |
| D-15 | A6 burn credit-label polish | **Deferred** to post-production update ([v1-production-scope.md](../updates/v1-production-scope.md)) |
| D-16 | B4 campaign revenue analytics | **Required** for v1 production |
| D-17 | v1 build order | **B4 → A5 → A3**; analytics before mobile shell |
| D-18 | Leaderboard v1 scope | **Undecided**; global platform rank (participants + creators) under review — do not ship per-campaign draft without decision |
| D-19 | Credits legacy / future FA2 + airdrop | **Suggested** — see [ADR-008](#adr-008); no v1 contract work for this path |
| D-20 | Redeem fee model | **Accepted and deployed (Shadownet):** if creator fee is 0, redeem charges `redeem_fee_default`; if creator fee is > 0, redeem charges `quantity × creator_fee` plus a one-time platform surcharge derived from creator fee, **capped at `redeem_fee_default`**, with admin surcharge bound at 25%. **Branch hardening (pending redeploy):** create-time guard enforces `creator_fee == 0` or `creator_fee >= redeem_fee_default` to block dust-fee bypass. See §10/§11/§12 notes — [redeem-fee-stacking-and-batch.md](../updates/redeem-fee-stacking-and-batch.md) |

Full tables: [documentation-and-roadmap-consolidation.md](documentation-and-roadmap-consolidation.md) §3 and §16.

---

*Burn-to-Redeem Tezos documentation · 2026-08-02*
