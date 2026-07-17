# Leaderboard (per-campaign)

**Status:** Planned — **undecided for v1 production**  
**Scope:** App (+ optional contract view); no product DB  
**Depends on:** Factory `get_redeem_credits`; preferably `get_redeems` view (B2)  
**Related:** [ADR-003](../architecture/decisions.md#adr-003) (deferred), [ADR-004](../architecture/decisions.md#adr-004), [v1-production-scope.md](v1-production-scope.md)  
**ADR / decisions:** [D-08](../architecture/decisions.md#d-ids), [D-12](../architecture/decisions.md#d-ids), [D-18](../architecture/decisions.md#d-ids)

> **Scope note (2026-07-17):** This document describes **per-campaign** ranking. Product direction may require a **global platform leaderboard** (participants + creators, extensible for tokens and community rewards). **Do not implement** this per-campaign draft until scope is confirmed. See [v1-production-scope.md](v1-production-scope.md#leaderboard-undecided).

---

## Goals

| Goal | Approach |
|------|----------|
| Show top participants per campaign | Rankings scoped to one `campaign_id` only |
| No app database for v1 | Candidate addresses + batch RPC / TzKT ops (Path 1) |
| Prefer public indexer later | After FA2 credits → TzKT token balances (Path 3) |
| Defer custom indexer | DipDup / minimal read DB only if needed before FA2 (ADR-003) |

Non-goals for v1: global platform rank; storing `total_credits_earned` on-chain; Supabase product tables.

---

## Ranking types (target)

| Ranking | Source today | v1 approach |
|---------|--------------|-------------|
| Top by current credits | `redeem_credits` | Batch `get_redeem_credits` over candidate addresses |
| Top by total redeems | `redeems` big_map | Add `get_redeems` view + batch calls |
| Top by lifetime credits earned | Not on-chain | Events / TzKT later; not required for v1 |

---

## Phasing

| Step | Deliverable | DB |
|------|-------------|----|
| 1 | `get_redeems` on-chain view + `getRedeems()` in `factory.ts` | None |
| 2 | Leaderboard v1 UI: TzKT ops → top participants; optional credit batch | None |
| 3 | FA2 credits → top balances via TzKT | TzKT |
| 4 | Optional indexer table | Deferred (ADR-003) |

---

## UI / API (sketch)

- UI: tab or route under campaign, e.g. `/burn/[campaign_id]/leaderboard` or panel on burn page.
- API (if needed): `GET /api/campaigns/[id]/leaderboard?sort=credits|redeems&limit=20` — may start client-only.

---

## Checklist

- [ ] Contract: `get_redeems` view
- [ ] App: `getRedeems` helper
- [ ] Candidate address discovery (TzKT ops / holders)
- [ ] Per-campaign leaderboard UI
- [ ] Document FA2 / TzKT path when credits migrate

Full analysis: [documentation-and-roadmap-consolidation.md](../architecture/documentation-and-roadmap-consolidation.md) §9.

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
