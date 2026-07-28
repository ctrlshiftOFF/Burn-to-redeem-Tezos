# Documentation and roadmap consolidation

**Status:** Historical — superseded as the operational source of truth (closed 2026-07-28). This document captured the July 2026 documentation/architecture audit and the reasoning behind it (ADRs, horizon model, leaderboard analysis, documentation governance model). Keep it for **rationale and context**; do not treat its status tables as current.  
**Audience:** Maintainers and agents researching *why* a decision was made. For *current* status, use the links below instead.  
**Originally reviewed:** 2026-07-17 · **Marked historical:** 2026-07-28  
**Current status lives in:** [`decisions.md`](decisions.md) (ADRs and D-IDs), [`roadmap/implementation.md`](roadmap/implementation.md) (horizons A–D), [`v1-production-scope.md`](../updates/v1-production-scope.md) (v1 scope and build order), [`updates/README.md`](../updates/README.md) (feature status index).

> **Note:** §2 (Executive summary), §5 (Current implementation state), §6 (diagram), and §13 (debt inventory) reflect the state as of **2026-07-17** and are **frozen** — some rows are known stale (e.g. campaign slug shown as "Planned" here is **Done**; see [ADR-002](decisions.md#adr-002)). They are left as historical record, not corrected in place. §3–§4 (product decisions, data architecture), §7–§10 (plans inventory, leaderboard analysis, ecosystem notes), and §11–§12 (documentation governance model, ADR rationale) remain useful background reading and are not superseded.

---

## Table of contents

1. [Purpose](#1-purpose)
2. [Executive summary](#2-executive-summary)
3. [Product decisions (closed and evolving)](#3-product-decisions-closed-and-evolving)
4. [Data architecture: on-chain vs off-chain](#4-data-architecture-on-chain-vs-off-chain)
5. [Current implementation state](#5-current-implementation-state)
6. [Parallel planning layers (the alignment problem)](#6-parallel-planning-layers-the-alignment-problem)
7. [Cursor plans inventory](#7-cursor-plans-inventory)
8. [Unified roadmap (proposed)](#8-unified-roadmap-proposed)
9. [Leaderboard and ranking (detailed)](#9-leaderboard-and-ranking-detailed)
10. [Ecosystem and tokenomics (long-term)](#10-ecosystem-and-tokenomics-long-term)
11. [Documentation governance model](#11-documentation-governance-model)
12. [Architecture decision records (draft)](#12-architecture-decision-records-draft)
13. [Documentation debt inventory](#13-documentation-debt-inventory)
14. [PR and release checklist](#14-pr-and-release-checklist)
15. [Recommended update order](#15-recommended-update-order)
16. [Open questions (resolved)](#16-open-questions-resolved-2026-07-17)
17. [Related documents](#17-related-documents)

---



## 1. Purpose

This document consolidates discussions from a deep codebase and documentation audit (July 2026). It answers:

- What is **implemented** vs **planned** vs **obsolete** in docs and plans.
- How **product decisions** (on-chain only for campaigns, minimal off-chain DB for ranking) fit together.
- How **documentation should stay current** as features ship.
- What the **unified roadmap** should look like when `docs/architecture/roadmap/` is rewritten.

**This file does not replace** feature specs in `docs/updates/` or the Factory spec. It is the **meta-layer** that ties them together until a formal `decisions.md` and updated roadmap are written.

---



## 2. Executive summary


| Area                                                                | State                                                                                    |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Factory v2** (per-token burn, `burn_batch`, `credits_per_redeem`) | Implemented in contract + app                                                            |
| **Burn UI Phase A** (selection grid + confirm carousel)             | Implemented on desktop                                                                   |
| **Production review (Sessions 01–05)**                              | Code findings marked fixed                                                               |
| **Release gate (Session 06)**                                       | Automated checks pass; manual E2E and production env pending                             |
| **Campaign slug on-chain**                                          | Planned — spec in `docs/updates/campaign-name-slug.md`                                   |
| **Mobile shell**                                                    | In progress — `docs/updates/mobile-strategy.md` (C–D done)                                 |
| **Leaderboard / ranking**                                           | Important future feature; v1 per-campaign **without DB**; TzKT after FA2; indexer deferred (ADR-003) |
| **Ecosystem** (platform token, staking, DAO)                        | Long-term — lives in `.cursor/plans/` only                                               |
| **Official roadmap (**`docs/architecture/roadmap/`**)**             | **Updated** — Horizons A–D; Supabase Phase 2–3 marked Rejected                             |
| **Reference docs** (`home-page`, `product`, `code-structure`)       | **Updated** (2026-07-17 docs sync) — simulation removed, `CampaignInterface` / `burn/` documented |


**Core tension:** Three parallel planning systems exist (official roadmap, `docs/updates/`, `.cursor/plans/`) without a promotion process or single source of truth for horizons.

**Resolution direction:**

1. **Campaigns and burn/redeem logic:** on-chain only (Factory is source of truth).
2. **Shareable URLs:** on-chain slug (`campaign-name-slug.md`) — not Supabase.
3. **Leaderboard / aggregations:** v1 without app DB (batch RPC / TzKT ops); full rankings via TzKT after FA2; custom indexer **deferred** (ADR-003).
4. **Documentation:** ADRs + horizon roadmap + per-feature `updates/`* status headers + PR checklist.

---



## 3. Product decisions (closed and evolving)



### 3.1 Closed decisions


| ID       | Decision                                                                                     | Implication                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **D-01** | No external **application database** for campaigns, slugs, or burn/redeem rules              | Reject original Roadmap Phase 2 (Supabase `campaigns` table)                                                       |
| **D-02** | Friendly URLs via **on-chain** `name`, `slug_base`, `slug`, `slug_index`                     | Canonical spec: `[docs/updates/campaign-name-slug.md](../updates/campaign-name-slug.md)`                           |
| **D-03** | `campaign_id` remains internal identity; burn/redeem entrypoints unchanged                   | Routes resolve slug → `campaign_id` via contract view                                                              |
| **D-04** | Mobile: guided flow on phone; keep 3-panel `LcdTerminalLayout` on desktop / tablet landscape | `[docs/updates/mobile-strategy.md](../updates/mobile-strategy.md)`                                                 |
| **D-05** | Burn selection = grid; burn confirm = carousel (not stacked cards)                           | Phase A done on desktop — `[docs/updates/burn-terminal-selection-ui.md](../updates/burn-terminal-selection-ui.md)` |
| **D-06** | Primary UI component name: `CampaignInterface` (not `BurnRedeemInterface`)                   | Update all reference docs                                                                                          |
| **D-07** | Canonical creator listing route: `/campaigns`; `/my-campaigns` redirects                     | Update README and guides                                                                                           |




### 3.2 Evolving decisions (document when finalized)


| ID       | Topic                             | Decision (2026-07-17)                                                                 | Notes                                                                                          |
| -------- | --------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **D-08** | Leaderboard data layer            | **Defer** DipDup / custom indexer until after FA2 credits (or proven product need)    | v1 = no DB (candidate addresses + batch RPC / TzKT ops); scope **per-campaign only**           |
| **D-09** | Ranking via TzKT                  | **Preferred** after credits become FA2                                                | Prefer TzKT over building custom indexer when balances are enumerable                          |
| **D-10** | Page-view analytics               | **Skip** until post–release gate; optional Plausible later                            | Not campaign truth; do not revive Supabase `analytics_events`                                  |
| **D-11** | Ecosystem token / staking / DAO   | Long-term; keep in plans / §10 only                                                   | Do **not** create `ecosystem-roadmap.md` until platform token scope is committed               |
| **D-12** | `total_credits_earned` storage    | **Indexer / events only** — do not add on-chain big_map now                           | Burn already emits `credits_earned`; revisit at FA2 migration if airdrop needs on-chain proof  |
| **D-13** | Stale Supabase roadmap docs       | **Rewrite + mark Rejected** (do not delete)                                           | Link ADR-001 / ADR-002; point slug work to `campaign-name-slug.md`                             |
| **D-14** | Audit v1 ↔ code reconciliation    | **Required before mainnet**                                                           | Map `audit_report.md` → `audit_reportv2.md` → current `factory.py`; do not treat v2 as final   |




### 3.3 Rejected approaches


| Approach                                       | Why rejected                                                    |
| ---------------------------------------------- | --------------------------------------------------------------- |
| Supabase for slug → `campaign_id` mapping      | Slug lives on-chain per D-02                                    |
| Supabase `analytics_events` as Phase 3 default | Replaced by on-chain ops + TzKT + optional read DB for rankings |
| Simulation mode (localStorage scheme on home)  | Removed in production review Session 03; docs not fully updated |


---



## 4. Data architecture: on-chain vs off-chain

Do not treat “no database” as absolute. Use two **data classes**:

### 4.1 Source of truth (on-chain)


| Data                                     | Storage                                | Consumers                 |
| ---------------------------------------- | -------------------------------------- | ------------------------- |
| Campaign config                          | Factory `campaigns` big_map            | App, wizard, burn page    |
| Slug resolution (future)                 | `slug_index` big_map + campaign record | Routes `/burn/[slug]`     |
| Credits (current)                        | `redeem_credits` big_map               | `get_redeem_credits` view |
| Redeem counts per address                | `redeems` big_map                      | Not yet exposed via view  |
| Platform / community / creator fee split | Factory storage + redeem logic         | Admin, redeem tx          |


**Rule:** Nothing that affects whether a burn or redeem succeeds may depend on off-chain storage.

### 4.2 Read models (off-chain, optional)


| Data                   | Purpose                                         | Acceptable backends                              |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Leaderboard rankings   | UI: top holders, top redeemers, lifetime earned | Minimal Postgres/SQLite via indexer; or TzKT API |
| Burn/redeem history UI | Faster queries than replaying all ops           | TzKT transfers/operations API                    |
| Page views / funnel    | Product analytics (optional)                    | Plausible, etc. — not campaign state             |


**Rule:** Read models are **derived** from chain (and optionally events). They can be rebuilt from chain history. They must not be the only place campaign rules live.

### 4.3 Three levels of “no database”


| Level | Meaning                                        | Fits this project?                                                 |
| ----- | ---------------------------------------------- | ------------------------------------------------------------------ |
| **A** | No app-owned DB (no Supabase for product)      | **Yes** — team decision                                            |
| **B** | No app DB; use public indexer (TzKT) for reads | **Yes** — especially after FA2 credits                             |
| **C** | Zero external services; only Tezos RPC         | **Partial** — impractical for full leaderboard with current ledger |


Document **D-08** as Level A + v1 without DB; defer Level-A minimal read DB unless ranking is required before FA2. Prefer Level B (TzKT) after FA2 credits.

---



## 5. Current implementation state



### 5.1 Contract (`contracts/src/factory.py`)


| Feature                                                               | Status                                       |
| --------------------------------------------------------------------- | -------------------------------------------- |
| `create_and_deposit` with `burn_tokens`, `credits_per_redeem`         | Done                                         |
| `burn_batch` multi-token                                              | Done                                         |
| `redeem` with quantity and fee split (platform / community / creator) | Done                                         |
| `get_campaign`, `get_redeem_credits`, `get_next_campaign_id`          | Done                                         |
| `name`, `slug_base`, `slug`, `slug_index`, `get_campaign_by_slug`     | **Not implemented**                          |
| `get_redeems` view                                                    | **Not implemented** (useful for leaderboard) |
| On-chain `total_credits_earned` per address                           | **Not stored**                               |




### 5.2 Application (`src/`)


| Feature                                   | Status              | Key paths                                                      |
| ----------------------------------------- | ------------------- | -------------------------------------------------------------- |
| Wizard → `create_and_deposit`             | Done                | `src/app/create/wizard/`                                       |
| Burn page `/burn/[campaign_id]`           | Done                | `src/app/burn/[campaign_id]/page.tsx`                          |
| `burnBatchForCampaign`, hook credits math | Done                | `src/lib/factory.ts`, `src/hooks/use-burn-redeem-state.ts`     |
| Burn grid + carousel (Phase A)            | Done                | `src/components/campaign-interface/layouts/lcd-terminal/burn/` |
| Home landing (no simulation)              | Done                | `src/app/page.tsx` → `CampaignInterface` without campaign      |
| Preview draft                             | **In progress** (polish chunk; E2E open) | `src/app/create/preview/`; [campaign-wizard-preview.md](../../updates/campaign-wizard-preview.md) |
| Creator campaigns list                    | Done                | `src/app/campaigns/`; `/my-campaigns` → redirect               |
| Slug routes / `campaign-slug.ts`          | **Not implemented** |                                                                |
| Leaderboard UI / API                      | **Not implemented** |                                                                |
| Mobile `MobileTerminalLayout`             | **In progress** (C–D done; E + review) | `layouts/mobile-terminal/*`, `use-layout-variant.ts` |




### 5.3 Production review


| Session | Focus                                         | Outcome                                                                       |
| ------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| 01–05   | Security, wizard, burn flow, admin, campaigns | Findings fixed in code                                                        |
| 06      | Release gate                                  | `no-go` until manual E2E checklist (12 items) and production env verification |


See `[docs/production-review/findings/session-06-report.md](../production-review/findings/session-06-report.md)`.

### 5.4 Minor gaps (polish, not blockers)


| Item                                                              | Source                        |
| ----------------------------------------------------------------- | ----------------------------- |
| Burn cell label “X editions = 1 credit” on terminal               | `burn-recipes-future-plan.md` |
| Redeem copy “X / Y credits needed” when `creditsPerRedeem > 1`    | Same                          |
| Wrong-network wallet warning                                      | Session 04 note               |
| `campaigns-page-content.tsx` TypeScript error                     | Pre-existing                  |
| Dead components `sections/burn-section.tsx`, `redeem-section.tsx` | No imports                    |


---



## 6. Parallel planning layers (the alignment problem)

```text
┌─────────────────────────────────────────────────────────────────┐
│  docs/architecture/roadmap/     OFFICIAL but STALE                │
│  Phase 1 done │ Phase 2 Supabase │ Phase 3 analytics DB         │
└─────────────────────────────────────────────────────────────────┘
                              ✕ contradicts D-01, D-02

┌─────────────────────────────────────────────────────────────────┐
│  docs/updates/                  NEAR-TERM specs (mixed status)    │
│  slug, mobile, burn UI, burn-recipes                            │
└─────────────────────────────────────────────────────────────────┘
                              ✓ closest to code; README intro wrong

┌─────────────────────────────────────────────────────────────────┐
│  .cursor/plans/                 LONG-TERM + agent drafts          │
│  leaderboard, FA2 credits, ecosystem tokenomics                   │
└─────────────────────────────────────────────────────────────────┘
                              ✗ not linked from official roadmap
```

**Required process:** When a decision closes in `.cursor/plans/`, promote a summary to `docs/architecture/decisions.md` and `docs/updates/<feature>.md`, then mark the plan `superseded`.

---



## 7. Cursor plans inventory

Files under `.cursor/plans/` (July 2026):


| Plan file                                        | Scope                                         | Horizon   | In official docs?                                        |
| ------------------------------------------------ | --------------------------------------------- | --------- | -------------------------------------------------------- |
| `credits_leaderboard_ranking_e85604d6.plan.md`   | Rankings from credits/redeems; TzKT after FA2 | Medium    | No — create `docs/updates/leaderboard.md` when committed |
| `credits_as_fungible_token_9592e2f3.plan.md`     | Credits as tradeable FA2                      | Long      | No                                                       |
| `artist_ecosystem_tokenomics_e4c39708.plan.md`   | Token, staking, LP, DAO, grants, airdrop      | Long      | No                                                       |
| `ecosystem_plans_consolidation_3709c0d4.plan.md` | Meta: unify splits, deprecate stale plans     | Meta      | No                                                       |
| `lcd_terminal_code_review_b2c8ffe8.plan.md`      | Code quality backlog for LCD terminal         | Tech debt | No                                                       |


**External plans** referenced by consolidation doc (outside repo): `tokenomics_full_plan`, `per-token_burn_amount`, `burn_recipes_future_plan`, etc. Treat repo `docs/updates/burn-recipes-future-plan.md` as canonical for burn recipes.

**Language note:** Several `.cursor/plans/` files are in Portuguese. When promoting to `docs/`, convert to English per [project conventions](../../.cursor/rules/project-conventions.mdc).

### 7.1 Artist ecosystem internal phases (from plan)


| Phase | Focus                                                                                |
| ----- | ------------------------------------------------------------------------------------ |
| 1     | Redeem fee + split (platform / community / creator) — **partially done in contract** |
| 2     | Active treasury: grants, multisig, manual buyback                                    |
| 3     | Platform token launch: anti-farming, airdrop, badges, DEX listing                    |
| 4     | Staking (token + NFTs + tez)                                                         |
| 5     | Credits as FA2 (after platform token)                                                |
| 6     | DAO (off-chain vote → on-chain)                                                      |


**Priority from plan:** Platform token before FA2 credits; leaderboard rewards tied to token launch phase.

---



## 8. Unified roadmap (proposed)

Replace the current three-phase Supabase roadmap with **horizons**. Use distinct phase names to avoid collision with mobile “Phase C” etc.

### Horizon A — App core (now → next sprints)


| ID  | Item                                                | Status   | Spec                                       |
| --- | --------------------------------------------------- | -------- | ------------------------------------------ |
| A1  | MVP on-chain (`/burn/[campaign_id]`)                | **Done** | `[roadmap/phase-1.md](roadmap/phase-1.md)` |
| A2  | Documentation sync (remove simulation, add `burn/`) | **Done** (2026-07-17) | This document §13–15; [decisions.md](decisions.md) |
| A3  | Manual E2E + production env (Session 06)            | Planned  | `session-06-report.md`                     |
| A4  | Campaign name + on-chain slug                       | Planned  | `campaign-name-slug.md`                    |
| A5  | Mobile shell (guided flow)                          | In progress | `mobile-strategy.md` Phases C–D done; E pending |
| A6  | Burn UI polish (credit labels)                      | Planned  | `burn-recipes-future-plan.md`              |




### Horizon B — Visibility and ranking (medium)


| ID  | Item                                                  | Status           | Spec / plan                                         |
| --- | ----------------------------------------------------- | ---------------- | --------------------------------------------------- |
| B1  | Leaderboard v1 (partial: known addresses + batch RPC / TzKT ops) | Planned   | Per-campaign only; no DB (D-08)                     |
| B2  | Contract view `get_redeems`                                      | Planned   | Same                                                |
| B3  | Minimal off-chain read DB (indexer aggregates)                   | Deferred  | ADR-003; revisit only if needed before FA2          |
| B4  | Creator/campaign analytics from on-chain ops (TzKT)              | Planned   | Replaces old Phase 3 SQL; not page-view analytics   |
| B5  | `/campaigns` and share links use slug                            | Blocked on A4 | `campaign-name-slug.md`                         |




### Horizon C — Ecosystem (long-term)


| ID  | Item                                     | Status   | Source                           |
| --- | ---------------------------------------- | -------- | -------------------------------- |
| C1  | Treasury grants + multisig governance    | Planned  | Artist ecosystem phase 2         |
| C2  | Platform token + anti-farming airdrop    | Planned  | Phase 3                          |
| C3  | Staking + LP                             | Planned  | Phase 4                          |
| C4  | Credits FA2                              | Planned  | `credits_as_fungible_token` plan |
| C5  | Full leaderboard via TzKT token balances | After C4 | Leaderboard plan Phase 2         |
| C6  | DAO                                      | Planned  | Phase 6                          |




### Horizon D — Technical (parallel)


| ID  | Item                                                                 |
| --- | -------------------------------------------------------------------- |
| D1  | LCD terminal code quality (`.cursor/plans/lcd_terminal_code_review`) |
| D2  | Next 16 + Taquito 25 upgrades (dependency triage)                    |
| D3  | Contract audit v1 reconciliation with current `factory.py`           |




### Mapping: old roadmap → new


| Old                        | New                                     |
| -------------------------- | --------------------------------------- |
| Phase 1 MVP                | Horizon A1 (done)                       |
| Phase 2 Supabase + slug    | **Rejected** → A4 on-chain slug         |
| Phase 3 Supabase analytics | **Rejected** → B3/B4 read models + TzKT |


---



## 9. Leaderboard and ranking (detailed)

Ranking is a **priority future feature**. Default path: **no app DB** for v1 (per-campaign), then **TzKT after FA2**. A minimal read database is **deferred** (ADR-003), not the default.

### 9.1 On-chain data today


| Storage                  | Type                                   | Meaning                           |
| ------------------------ | -------------------------------------- | --------------------------------- |
| `redeem_credits`         | `big_map((campaign_id, address), nat)` | Current unspent credits           |
| `redeems`                | `big_map((campaign_id, address), nat)` | Lifetime redeem count per address |
| `campaign.redeem_quantity_total` | `nat`                                  | Global redeems for campaign       |


**Views today:** `get_redeem_credits(campaign_id, address)` only — one address at a time.

**Gap:** `big_map` keys are not enumerable via standard RPC. You cannot list “all addresses with credits” from the contract alone.

### 9.2 Ranking types


| Ranking                        | Source              | With ledger (now)                                   | With FA2 credits (future) |
| ------------------------------ | ------------------- | --------------------------------------------------- | ------------------------- |
| Top by current credits         | `redeem_credits`    | Partial: batch RPC over candidate addresses         | TzKT `/tokens/balances`   |
| Top by total redeems           | `redeems`           | Partial + add `get_redeems` view                    | Transfer / op history     |
| Top by lifetime credits earned | Not stored on-chain | **Not possible** without indexer or contract change | TzKT mint history         |




### 9.3 Implementation paths



#### Path 1 — No app DB (limited)

- Build candidate address list: Objkt holders of burn collection, wallets seen in TzKT ops for factory `burn_batch`/`redeem`.
- Batch-call `get_redeem_credits` (and `get_redeems` when added).
- **Pros:** No infra. **Cons:** Incomplete ranking; misses addresses not in candidate set.



#### Path 2 — Minimal off-chain read DB (**deferred**, ADR-003)

Only if ranking is required before FA2 and Path 1 / TzKT ops are insufficient:

- Indexer (e.g. DipDup) or worker watches Factory `burn_batch` and `redeem`.
- Maintain small aggregate table, e.g.:

```text
campaign_leaderboard (
  campaign_id,
  address,
  credits_balance,
  total_redeems,
  total_credits_earned,
  updated_at
)
```

- App: `GET /api/campaigns/[id]/leaderboard?sort=credits|redeems&limit=20`
- UI: `/burn/[campaign_id]/leaderboard` or tab on campaign page.

**This is not Supabase product DB.** It is a derived cache; chain remains authoritative for balances at tx time. Default plan is Path 1 → Path 3, not Path 2.

#### Path 3 — FA2 credits + TzKT (future)

After credits become FA2 per campaign (or global credit contract):

- Top balances: TzKT token balances API.
- Total earned: sum mint events per address.
- Custom indexer may become optional.



### 9.4 Recommended phasing for ranking

Aligned with §16 decisions (2026-07-17): defer indexer; prefer TzKT after FA2; per-campaign only.


| Step | Deliverable                                                      | DB                                      |
| ---- | ---------------------------------------------------------------- | --------------------------------------- |
| 1    | Add `get_redeems` on-chain view + `getRedeems()` in `factory.ts` | None                                    |
| 2    | Leaderboard v1: TzKT ops → “top participants” by tx count        | None (per-campaign UI)                  |
| 3    | FA2 credits migration → top balances via TzKT                    | TzKT primary                            |
| 4    | Optional: indexer + minimal table only if needed before FA2      | **Deferred** (ADR-003); not default path |




### 9.5 What not to put in the read DB

- Campaign configuration (use `get_campaign`)
- Slug mapping (use `get_campaign_by_slug` after A4)
- Whether a user can redeem (use live `get_redeem_credits` at tx time)

---



## 10. Ecosystem and tokenomics (long-term)

Summarized from `.cursor/plans/artist_ecosystem_tokenomics_e4c39708.plan.md`. **Not committed in** `docs/` **yet.**

### 10.1 Confirmed directions (from plan iteration)


| Topic                 | Direction                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------- |
| Platform token        | Hybrid utility + governance                                                                   |
| Community wallet      | Funded from redeem fee share only                                                             |
| Creator revenue share | ~10% of redeem fee (from platform portion) — **contract already has creator split machinery** |
| Staking               | Platform token + NFTs + tez (later)                                                           |
| Leaderboard rewards   | Badges/NFTs + airdrop for top users at token launch                                           |
| Credits FA2           | After platform token                                                                          |
| DAO                   | Gradual: multisig → off-chain vote → on-chain                                                 |




### 10.2 Example redeem fee split (0.25 tez)


| Destination | Share |
| ----------- | ----- |
| Platform    | 65%   |
| Community   | 25%   |
| Creator     | 10%   |


Verify against live `redeem_*_per_thousand` storage before documenting as final.

### 10.3 Dependency graph

```mermaid
flowchart TB
  subgraph now [Shipped]
    Factory[Factory burn/redeem]
    Split[Redeem fee split]
  end

  subgraph medium [Horizon B]
    LB[Leaderboard read DB]
    Slug[On-chain slug]
  end

  subgraph long [Horizon C]
    Token[Platform token]
    Stake[Staking]
    FA2[Credits FA2]
    DAO[DAO]
  end

  Factory --> Slug
  Factory --> LB
  Split --> Token
  Token --> Stake
  Token --> FA2
  LB --> Token
  FA2 --> LB
  Stake --> DAO
```



---



## 11. Documentation governance model



### 11.1 Four layers


| Layer                     | Location                                      | Changes when                                   |
| ------------------------- | --------------------------------------------- | ---------------------------------------------- |
| **1. Decisions**          | `docs/architecture/decisions.md` (to create)  | Team closes or changes policy                  |
| **2. Roadmap horizons**   | `docs/architecture/roadmap/implementation.md` | Start/finish major initiatives                 |
| **3. Feature specs**      | `docs/updates/<feature>.md`                   | Design and implementation of that feature      |
| **4. As-built reference** | `docs/reference/`*, `docs/product/*`          | Behavior or structure changes in app           |
| **Drafts**                | `.cursor/plans/`                              | Exploration; promote to layer 1–3 when decided |




### 11.2 Standard feature spec header

Every `docs/updates/*.md` should eventually include:

```markdown
**Status:** planned | in progress | implemented (partial) | superseded
**Scope:** contract | app | infra | docs
**Depends on:** ...
**Related:** ...
**ADR:** D-0X (if any)
```



### 11.3 Promotion workflow (plan → docs)

1. Decision made in discussion or `.cursor/plans/`.
2. Add or update ADR in `decisions.md`.
3. Create or update `docs/updates/<feature>.md` with status and checklist.
4. Add row to horizon table in `implementation.md`.
5. Mark `.cursor/plans/<file>` as superseded (header note).
6. On implementation PR: update `reference/` and `product/` as-built docs.



### 11.4 Phase naming convention

Avoid ambiguity:


| Name                    | Meaning                                 |
| ----------------------- | --------------------------------------- |
| **Horizon A/B/C**       | Product roadmap in `implementation.md`  |
| **Mobile Phase A–E**    | Responsive work in `mobile-strategy.md` |
| **Ecosystem Phase 1–6** | Tokenomics in artist ecosystem plan     |


Never use bare “Phase 2” without prefix in new docs.

### 11.5 Cursor rules gap

Current rules: `[.cursor/rules/project-conventions.mdc](../../.cursor/rules/project-conventions.mdc)`, `[.cursor/rules/contracts-wsl.mdc](../../.cursor/rules/contracts-wsl.mdc)`.

**Recommended additions** (future rule or `decisions.md`):

- English for promoted docs and plans.
- `CampaignInterface` as canonical component name.
- `/campaigns` as canonical creator route.
- On-chain source of truth; read DB only for aggregates.
- PR must update docs when user-visible behavior changes.

---



## 12. Architecture decision records (draft)

Copy into `docs/architecture/decisions.md` when created.

### ADR-001: On-chain campaign source of truth

**Status:** Accepted  
**Context:** Campaign burn rules, rewards, and eligibility must not depend on a central app database.  
**Decision:** Factory contract is the sole source of truth for campaign state and burn/redeem logic.  
**Consequences:** No Supabase `campaigns` table; app reads via Taquito views and entrypoints.

### ADR-002: On-chain slug for shareable URLs

**Status:** Accepted  
**Context:** Human-friendly links without an app DB.  
**Decision:** Store `name`, `slug_base`, `slug`, and `slug_index` on-chain; URLs `/burn/{slug}` with numeric id fallback.  
**Consequences:** New factory deploy required; spec in `campaign-name-slug.md`.

### ADR-003: Minimal off-chain read database for leaderboard (deferred)

**Status:** Deferred (2026-07-17)  
**Context:** `redeem_credits` big_map is not enumerable; lifetime credits earned is not stored on-chain. Ranking is a product priority, but DipDup / custom worker infra is premature before FA2 credits.  
**Decision:** Do **not** build DipDup or a custom indexer for leaderboard v1. Ship leaderboard v1 as Path 1 (candidate addresses + batch RPC / TzKT operation history), **per-campaign only**. Revisit a minimal derived DB only if ranking is needed before FA2 and TzKT is insufficient.  
**Consequences:** No indexer infra in Horizon B by default; document in `docs/updates/leaderboard.md` when scheduled. Not the same as rejected Supabase product DB. See D-08, D-12.

### ADR-004: TzKT as read-only indexer (accepted direction)

**Status:** Accepted as preferred path (2026-07-17)  
**Context:** Reduces need for custom DB when data is exposed by public indexers.  
**Decision:** Prefer TzKT APIs for operation history and (after FA2 credits) token balances before building custom indexers.  
**Consequences:** Dependency on TzKT availability; network-specific endpoints (mainnet vs Shadownet). Full balance leaderboards expected after Horizon C (FA2 credits).

### ADR-005: UI component and route naming

**Status:** Accepted  
**Decision:** `CampaignInterface` is the canonical burn/redeem shell; `/campaigns` is the canonical creator dashboard; `/my-campaigns` redirects.  
**Consequences:** Update stale references to `BurnRedeemInterface` and simulation flows.

### ADR-006: Simulation mode removed

**Status:** Accepted  
**Context:** Session 03 removed `simulation-scheme.ts` and localStorage simulation path.  
**Decision:** Home `/` is landing/attract or preview only; real flow is `/burn/[campaign_id]` and `/create/preview`.  
**Consequences:** Rewrite `home-page.md`, `product/README.md`, `architecture/overview.md`, `flow-ui-factory.md`.

---



## 13. Documentation debt inventory



### 13.1 Critical (describes removed or wrong product)

**Status (2026-07-17):** Documentation sync pass completed for the files below. Keep this list as historical debt inventory; re-check only if regressions appear.


| File                                                                       | Issue (was)                                             | Resolved |
| -------------------------------------------------------------------------- | ------------------------------------------------------- | -------- |
| `[docs/reference/home-page.md](../reference/home-page.md)`                 | `BurnRedeemInterface`, simulation, dropdown, old layout | Yes      |
| `[docs/product/README.md](../product/README.md)`                           | Simulation, `BurnRedeemInterface`                       | Yes      |
| `[docs/architecture/overview.md](overview.md)`                             | Simulation flow, `simulation-scheme.ts`                 | Yes      |
| `[docs/architecture/README.md](README.md)`                                 | Same simulation references                              | Yes      |
| `[docs/architecture/flow-ui-factory.md](flow-ui-factory.md)`               | Simulate to home, `BurnRedeemInterface` on home         | Yes      |
| `[docs/architecture/roadmap/implementation.md](roadmap/implementation.md)` | Supabase Phase 2–3                                      | Yes      |
| `[docs/architecture/roadmap/README.md](roadmap/README.md)`                 | Supabase in phase table                                 | Yes      |
| `[docs/architecture/roadmap/phase-1.md](roadmap/phase-1.md)`               | Simulation; “move to Supabase Phase 2”                  | Yes      |




### 13.2 Medium (partially outdated)

**Status (2026-07-17):** Addressed in the same docs pass.


| File                                                                                     | Issue (was)                                                               | Resolved |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| `[docs/reference/code-structure.md](../reference/code-structure.md)`                     | Missing `burn/`, `layout/`, `campaigns/`, preview; wrong home description | Yes      |
| `[docs/reference/burn-redeem-structure.md](../reference/burn-redeem-structure.md)`       | Missing `burn/`; `simulation-scheme.ts`                                   | Yes      |
| `[docs/updates/README.md](../updates/README.md)`                                         | All “not implemented”; burn UI done                                       | Yes      |
| `[docs/updates/burn-recipes-future-plan.md](../updates/burn-recipes-future-plan.md)`     | Body reads like todo; mostly done                                         | Header   |
| `[docs/updates/burn-terminal-selection-ui.md](../updates/burn-terminal-selection-ui.md)` | As-built doc synced (2026-07-17) | Done |
| `[docs/updates/mobile-strategy.md](../updates/mobile-strategy.md)`                       | Phase A prerequisite marked complete | Done |
| `[docs/README.md](../README.md)`                                                         | Index mentions Simulation; omits consolidation doc                        | Yes      |
| `[README.md](../../README.md)` (root)                                                    | `/my-campaigns` vs `/campaigns`                                           | Yes      |




### 13.3 Accurate or planned (minor updates only)


| File                                                                       | Notes                                      |
| -------------------------------------------------------------------------- | ------------------------------------------ |
| `[docs/architecture/contracts/factory-spec.md](contracts/factory-spec.md)` | Good                                       |
| `[docs/updates/campaign-name-slug.md](../updates/campaign-name-slug.md)`   | Planned — canonical slug spec              |
| `[docs/updates/leaderboard.md](../updates/leaderboard.md)`                 | Stub created 2026-07-17                    |
| `[docs/architecture/decisions.md](decisions.md)`                           | Created 2026-07-17 from §12                |
| `[docs/production-review/README.md](../production-review/README.md)`       | Tracker coherent                           |




### 13.4 Code cleanup (optional, document or remove)


| Item                                         | Notes  |
| -------------------------------------------- | ------ |
| `src/components/sections/burn-section.tsx`   | Unused |
| `src/components/sections/redeem-section.tsx` | Unused |


---



## 14. PR and release checklist

Add to PR template or contributor guide when docs pass starts.

### 14.1 Every feature PR

- [ ] User-visible behavior changed → update `docs/product/` or relevant `docs/reference/`
- [ ] New routes/components → update `code-structure.md` and/or `burn-redeem-structure.md`
- [ ] Implements item from `docs/updates/*` → update **Status** and checklist in that file
- [ ] New policy (e.g. read DB) → ADR in `decisions.md`
- [ ] Roadmap horizon item started or finished → one line in `implementation.md`



### 14.2 Release / production gate

- [ ] Session 06 E2E checklist exercised on target network
- [ ] `NEXT_PUBLIC_FACTORY_ADDRESS` and RPC documented for production
- [ ] No critical doc drift in §13.1 for shipped features
- [ ] Dependency upgrade risks acknowledged (Next 16, Taquito 25)

---



## 15. Recommended update order

When executing the documentation pass (separate PRs acceptable):

### PR 1 — Decisions and roadmap skeleton

1. Create `docs/architecture/decisions.md` from §12 (include Deferred ADR-003 and Accepted ADR-004).
2. Rewrite `roadmap/implementation.md` and `roadmap/README.md` with Horizons A–D (§8); mark old Phase 2–3 Supabase **Rejected** (D-13), do not delete history blindly.
3. Update `phase-1.md` closing paragraph (no Supabase; point to A4 slug).
4. Add decision note to top of `schemas-shareable-links.md` (Option 2 rejected for this project).
5. Link this consolidation doc from `architecture/README.md` and `docs/README.md`.
6. Schedule audit reconciliation (D-14) before mainnet — separate from docs PRs if needed.



### PR 2 — As-built reference

1. Rewrite `home-page.md`, `product/README.md`, `overview.md`, `flow-ui-factory.md`, `architecture/README.md`.
2. Update `code-structure.md` and `burn-redeem-structure.md` with `burn/` module and `CampaignInterface`.
3. Fix root `README.md` routes (`/campaigns`).



### PR 3 — Updates index and feature status

1. Reorganize `updates/README.md` (Implemented / In progress / Planned / Ecosystem).
2. ~~Refresh `burn-recipes-future-plan.md`, `burn-terminal-selection-ui.md`, `mobile-strategy.md` headers.~~ Done 2026-07-17.
3. Create stub `docs/updates/leaderboard.md` from §9 when ranking work is scheduled.



### PR 4 — Cursor hygiene (optional)

1. Add `architecture-decisions` note to `.cursor/rules/` or extend `project-conventions.mdc`.
2. Mark stale `.cursor/plans/` with `superseded by docs/...` headers.

---



## 16. Open questions (resolved 2026-07-17)

Former open questions closed as product/architecture decisions. Mapped IDs: D-08–D-14 and ADR-003 / ADR-004.


| #   | Question                                                              | Decision                                                                                                                                 |
| --- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Final ADR-003: DipDup vs custom worker vs delay until FA2?            | **Delay until FA2** (or proven need before then). Leaderboard v1 = Path 1, no DB. ADR-003 → **Deferred**. Prefer TzKT after FA2 (ADR-004). |
| 2   | Store `total_credits_earned` on-chain vs indexer-only?                | **Indexer / events only.** Do not add on-chain storage now. Burn already emits `credits_earned`. Revisit at FA2 if needed (D-12).          |
| 3   | Leaderboard scope: per-campaign only or global platform rank?         | **Per-campaign only** for v1. Global rank deferred to Horizon C (token / airdrop) (D-08).                                                  |
| 4   | Page-view analytics: skip vs Plausible?                               | **Skip** until after Session 06 / release gate. Optional Plausible later; never Supabase `analytics_events` (D-10).                        |
| 5   | Promote ecosystem phases to `docs/architecture/ecosystem-roadmap.md`? | **No** until platform token scope is committed. Keep summary in §10 / plans only (D-11).                                                   |
| 6   | Phase 2 Supabase docs: archive section or delete outright?            | **Rewrite + mark Rejected** with links to ADR-001 / ADR-002. Do not delete (D-13).                                                         |
| 7   | Reconcile `contracts/audit/audit_report.md` v1 with current factory   | **Yes, before mainnet.** Map v1 → v2 → current `factory.py`; do not treat v2 alone as final mainnet audit (D-14).                          |


---



## 17. Related documents



### In repo


| Document                                                                                                                         | Role                          |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `[docs/updates/campaign-name-slug.md](../updates/campaign-name-slug.md)`                                                         | Next major on-chain feature   |
| `[docs/updates/mobile-strategy.md](../updates/mobile-strategy.md)`                                                               | Responsive burn/redeem        |
| `[docs/updates/burn-terminal-selection-ui.md](../updates/burn-terminal-selection-ui.md)`                                         | Desktop burn UI (implemented) |
| `[docs/production-review/findings/session-06-report.md](../production-review/findings/session-06-report.md)`                     | Release gate                  |
| `[.cursor/plans/credits_leaderboard_ranking_e85604d6.plan.md](../../.cursor/plans/credits_leaderboard_ranking_e85604d6.plan.md)` | Leaderboard draft             |
| `[.cursor/plans/artist_ecosystem_tokenomics_e4c39708.plan.md](../../.cursor/plans/artist_ecosystem_tokenomics_e4c39708.plan.md)` | Ecosystem draft               |




### To create


| Document                                 | Purpose                                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| ~~`docs/architecture/decisions.md`~~     | **Created** 2026-07-17                                                  |
| ~~`docs/updates/leaderboard.md`~~        | **Created** 2026-07-17 (per-campaign; Path 1 first)                     |
| `docs/architecture/ecosystem-roadmap.md` | **Deferred** until token scope commits (D-11); do not create yet        |
| Audit reconciliation note                | Before mainnet: v1 ↔ v2 ↔ `factory.py` (D-14)                           |


---

*Burn-to-Redeem Tezos documentation · Historical consolidation, closed 2026-07-28 · originally 2026-07-17*