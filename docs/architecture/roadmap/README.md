# Roadmap

Implementation is tracked by **horizons A–D** (app core → visibility → ecosystem → technical). The old Phase 2–3 Supabase plan is **rejected** ([ADR-001](../decisions.md#adr-001), [ADR-002](../decisions.md#adr-002)).

## Horizons

| Horizon | Focus | DB for product state | Links | Goal |
|---------|--------|----------------------|-------|------|
| **A** | App core | No | `/burn/[campaign_id]` (slug shipped) | Ship and harden MVP |
| **B** | Visibility / ranking | No (v1); indexer deferred | Per-campaign leaderboard | Rankings + TzKT analytics |
| **C** | Ecosystem | N/A | — | Token / FA2 credits / DAO |
| **D** | Technical | — | — | Quality, upgrades, audit |

## Documents

| Document | Description |
|----------|-------------|
| [Implementation roadmap](implementation.md) | Horizons A–D, rejected Supabase phases, monetization |
| [v1 production scope](../../updates/v1-production-scope.md) | First release scope and build order (B4 → A5 → A3) |
| [Phase 1](phase-1.md) | Historical MVP checklist (Horizon A1 — **done**) |
| [Decisions](../decisions.md) | ADRs |
| [Documentation consolidation](../documentation-and-roadmap-consolidation.md) | Full audit, debt inventory, update order |

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
