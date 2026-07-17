# v1 production scope (Shadownet → release)

**Status:** Active — governs what ships in the first production release  
**Network:** Shadownet until Session 06 gate passes; then mainnet  
**Decided:** 2026-07-17  
**Related:** [implementation.md](../architecture/roadmap/implementation.md), [decisions.md](../architecture/decisions.md#d-ids)

This document records **scope and build order** for the first production release. Horizons A–D remain the long-term model; here we narrow what is **in**, **out**, or **undecided** for v1.

---

## Context

The app is in **final development on Shadownet** before production. Core flows (create, slug URLs, burn batch, redeem) are implemented. Remaining work is feature completion and the Session 06 release gate — not a Supabase or app-DB layer ([ADR-001](../architecture/decisions.md#adr-001)).

---

## v1 scope decisions

| ID | Item | v1 decision | Spec |
|----|------|-------------|------|
| — | MVP on-chain, slug, desktop burn UI | **In** — done | [phase-1.md](../architecture/roadmap/phase-1.md), [campaign-name-slug.md](campaign-name-slug.md), [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md) |
| **B4** | Campaign revenue analytics (TzKT) | **In** — required | [campaign-revenue-analytics.md](campaign-revenue-analytics.md) |
| **A5** | Mobile shell (guided flow) | **In** — after B4 | [mobile-strategy.md](mobile-strategy.md) Phases C–E |
| **A3** | Manual E2E + production env | **In** — after features | [session-06-release-gate.md](../production-review/session-06-release-gate.md) |
| **A6** | Burn UI polish (credit labels) | **Out** — post-production | [burn-recipes-future-plan.md](burn-recipes-future-plan.md) §6–7 |
| **B1/B2** | Leaderboard | **Undecided** for v1 | See [Leaderboard](#leaderboard-undecided) below |
| **D3** | Audit reconciliation | **Before mainnet**, not blocking Shadownet feature work | [D-14](../architecture/decisions.md#d-ids) |
| **D2** | Next 16 / Taquito 25 | **Deferred** during feature sprint | Dependency triage doc |

### A6 — deferred (post-production)

Per-token credit labels (“X editions = 1 credit”) and extra redeem copy add cognitive load for creators and users. The burn/redeem **logic** is already shipped; polish is a follow-up update after release ([D-15](../architecture/decisions.md#d-ids)).

### B4 — required for v1

Creators and admins need per-campaign TEZ revenue (creator / community / platform) derived from on-chain ops via TzKT — no product DB ([ADR-004](../architecture/decisions.md#adr-004)). This replaces the rejected Supabase analytics phase ([D-16](../architecture/decisions.md#d-ids)).

Deliverables: `tzkt-endpoint.ts`, `campaign-revenue.ts`, `GET /api/campaigns/[id]/revenue`, **Status** dropdown on `/campaigns`, admin revenue columns.

### A5 — after B4

Mobile burn/redeem is unusable on phone portrait today (`LcdTerminalLayout` overflow). Guided mobile shell ships in v1 but **after** revenue analytics so creator/admin surfaces are complete first ([D-17](../architecture/decisions.md#d-ids)).

---

## Build order (current)

Execute in this order. Steps are **sequential priorities**, not calendar estimates.

```text
1. B4  Campaign revenue analytics     ← current focus
2. A5  Mobile shell (Phases C → D → E)
3. A3  Session 06 release gate (E2E + env)
─── post-production ───
4. A6  Burn UI credit-label polish
─── TBD ───
5. B1/B2  Leaderboard (scope TBD)
```

Shared foundation from B4 (`tzkt-endpoint.ts`, TzKT query patterns) will be reused if/when leaderboard is implemented.

---

## Leaderboard (undecided)

The draft spec [leaderboard.md](leaderboard.md) describes **per-campaign** ranking only. Product direction may prefer a **global platform leaderboard** instead:

| Aspect | Draft spec (`leaderboard.md`) | Product direction under review |
|--------|------------------------------|--------------------------------|
| Scope | Top participants per `campaign_id` | Global rank across all platform users |
| Creators | Not ranked | Creators included (separate or combined view) |
| Future | FA2 credits via TzKT | Integrate platform token + community rewards (Horizon C) |

**Do not implement per-campaign leaderboard** until scope is confirmed. If v1 includes ranking, write a new **global** spec first ([D-18](../architecture/decisions.md#d-ids)). ADR-003 (no custom indexer by default) and ADR-004 (TzKT) still apply.

---

## Shadownet feature-complete checklist

Before running the full Session 06 gate:

- [x] Create campaign with slug, multi-token burn, `credits_per_redeem`
- [x] Share `/burn/{slug}`; resolve by slug or numeric id
- [x] Desktop burn: selection grid → confirm carousel → `burn_batch`
- [x] Redeem with credits and fee
- [ ] `/campaigns` → **Status** with TEZ revenue breakdown (B4)
- [ ] `/admin` revenue columns (B4)
- [ ] Mobile guided burn/redeem flow (A5)
- [ ] Manual E2E on Shadownet (A3)

---

## Related documents

| Document | Role |
|----------|------|
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | B4 implementation spec |
| [mobile-strategy.md](mobile-strategy.md) | A5 layout and phases |
| [leaderboard.md](leaderboard.md) | Draft per-campaign spec — **superseded pending global decision** |
| [implementation.md](../architecture/roadmap/implementation.md) | Horizons A–D overview |
| [README.md](README.md) | Updates index |

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
