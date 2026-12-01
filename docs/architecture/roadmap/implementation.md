# Implementation roadmap

Product delivery is organized by **horizons** (A–D), not the old three-phase Supabase plan. Decisions: [decisions.md](../decisions.md). Working source: [documentation-and-roadmap-consolidation.md](../documentation-and-roadmap-consolidation.md) §8.

---

## Overview

| Horizon | Focus | Status |
|---------|--------|--------|
| **A** — App core | MVP on-chain, docs sync, slug, burn UI, mobile | In progress (A1–A2, A4, D-05 done; A5 layout done 2026-11-25, device review and contract error open) |
| **B** — Visibility | TzKT analytics, leaderboard (TBD), slug routes | B4 in progress (verify blocked); B5 done; B1 admin-only MVP shipped; public scope still undecided |
| **C** — Ecosystem | Token, staking, FA2 credits, DAO | Long-term |
| **D** — Technical | LCD quality, dependency upgrades, audit reconciliation | Parallel |

### v1 production (Shadownet → release)

Canonical scope and **build order**: [v1-production-scope.md](../../updates/v1-production-scope.md).

| Priority | Item | v1 |
|----------|------|-----|
| 1 | **B4** — Campaign revenue analytics | **In progress** — app shipped; verify blocked (wallets + Shadownet) |
| 2 | **A5** — Mobile shell | **In progress** — layout done 2026-11-25; wallet connect verified on Vercel; device review and mobile contract error still open |
| 3 | **A3** — Session 06 release gate | **Required** — after features |
| — | **A6** — Burn credit-label polish | **Post-production** |
| — | **B1/B2** — Leaderboard | Admin-only MVP in app; public scope **undecided** (global under review) |

---

## Horizon A — App core

| ID | Item | Status | Spec |
|----|------|--------|------|
| A1 | MVP on-chain (`/burn/[campaign_id]`) | **Done** | [phase-1.md](phase-1.md) |
| A2 | Documentation sync (remove simulation, add `burn/`) | **Done** | Consolidation §13–15; [decisions.md](../decisions.md) |
| A3 | Manual E2E + production env (Session 06) | Planned | [session-06-report.md](../../production-review/findings/session-06-report.md) |
| A4 | Campaign name + on-chain slug | **Done** (Shadownet) | [campaign-name-slug.md](../../updates/campaign-name-slug.md) |
| A5 | Mobile shell (guided flow) | **In progress** (layout done 2026-11-25; device review and mobile contract error open) | [mobile-strategy.md](../../updates/mobile-strategy.md) |
| A6 | Burn UI polish (credit labels) | **Deferred** (post-prod) | [burn-recipes-future-plan.md](../../updates/burn-recipes-future-plan.md) |
| — | Burn selection grid + confirm carousel (D-05) | **Done** | [burn-terminal-selection-ui.md](../../updates/burn-terminal-selection-ui.md) |

---

## Horizon B — Visibility and ranking

| ID | Item | Status | Spec / notes |
|----|------|--------|--------------|
| B1 | Leaderboard v1 | **In progress** (admin-only MVP) | Public scope remains undecided; do not ship per-campaign draft without decision ([leaderboard.md](../../updates/leaderboard.md), [v1-production-scope.md](../../updates/v1-production-scope.md)) |
| B2 | Contract view `get_redeems` | Planned (with B1) | Same |
| B3 | Minimal off-chain read DB (indexer) | **Deferred** | [ADR-003](../decisions.md#adr-003) |
| B4 | Creator/campaign analytics from on-chain ops (TzKT) | **In progress** — verify blocked (§14) | [campaign-revenue-analytics.md](../../updates/campaign-revenue-analytics.md) |
| B5 | `/campaigns` and share links use slug | **Done** | Part of A4 — [campaign-name-slug.md](../../updates/campaign-name-slug.md) |

---

## Horizon C — Ecosystem (long-term)

| ID | Item | Status |
|----|------|--------|
| C1 | Treasury grants + multisig governance | Planned |
| C2 | Platform token + anti-farming airdrop | Planned |
| C3 | Staking + LP | Planned |
| C4 | Credits FA2 | Planned |
| C5 | Full leaderboard via TzKT token balances | After C4 |
| C6 | DAO | Planned |

Do **not** promote a separate `ecosystem-roadmap.md` until platform token scope is committed ([D-11](../decisions.md#d-ids)).

---

## Horizon D — Technical (parallel)

| ID | Item |
|----|------|
| D1 | LCD terminal code quality |
| D2 | Next 16.4.6 + Taquito 25.2 landed in the app (2026-12-01); Shadownet wallet re-pair still open |
| D3 | Contract audit v1 reconciliation with current `factory.py` (before mainnet) |

---

## Rejected: old Phase 2–3 (Supabase)

> **Status: Rejected** — see [ADR-001](../decisions.md#adr-001) and [ADR-002](../decisions.md#adr-002).

The previous roadmap described:

| Old phase | What it proposed | Replacement |
|-----------|------------------|-------------|
| **Phase 2** — UX with Supabase | `campaigns` table mapping slug → `campaign_id` | **A4** on-chain `name` / `slug` / `slug_index` |
| **Phase 3** — Analytics DB | `analytics_events` table, creator dashboards from SQL | **B4** TzKT / on-chain ops; optional Plausible later for page views ([D-10](../decisions.md#d-ids)); **not** product state |

Historical detail of the rejected plan is preserved below for context only. Do not implement it.

### Historical Phase 2 (rejected)

- Supabase `campaigns` table with `slug`, `factory_address`, `campaign_id`, metadata.
- Routing `/burn/[slug]` via DB lookup.

### Historical Phase 3 (rejected)

- `analytics_events` for link opened, burn started/completed, redeem completed.
- “My Schemas” and analytics pages backed by that table.

---

## Monetization (current)

Platform fee on `create_and_deposit` (`get_platform_fee`) and per-redeem fee with split (platform / community / creator) are implemented in the Factory. See [factory-fees-donation.md](../contracts/factory-fees-donation.md).

---

## Summary

| Item | Decision |
|------|----------|
| **Model** | Factory (one contract, many campaigns); share link = `/burn/{slug}` with numeric id fallback. |
| **Horizon A1** | Done — no app DB for campaign truth. |
| **Slug (A4 / B5)** | Done on Shadownet — on-chain slug (ADR-002). |
| **Burn UI (D-05)** | Desktop selection grid + confirm carousel — done. |
| **v1 build order** | B4 (verify blocked) → **A5 in progress** → A3 (release gate). See [v1-production-scope.md](../../updates/v1-production-scope.md). |
| **Leaderboard** | Undecided for v1; global platform vision may replace per-campaign draft (ADR-003, ADR-004). |
| **Analytics (B4)** | App shipped; verification blocked — overlapping wallets + Shadownet stall ([campaign-revenue-analytics.md](../../updates/campaign-revenue-analytics.md) §14). |
| **Wizard preview** | Polish chunk landed (restore/banner/empty); Shadownet E2E + mobile re-test open ([campaign-wizard-preview.md](../../updates/campaign-wizard-preview.md)). |
| **Mobile (A5)** | Layout done 2026-11-25 (fixed dashboard, no page scroll). Wallet connect verified on Vercel. Device review and the mobile contract error are still open. |
| **A6 polish** | Deferred to post-production update. |

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
