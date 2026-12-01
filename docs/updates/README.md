# Updates — Feature specs and deferred work

Specs for features in flight or planned. Status headers follow the consolidation governance model.

**v1 production scope and build order:** [v1-production-scope.md](v1-production-scope.md) (B4 → A5 → A3; A6 post-prod; leaderboard TBD).

**Later refinement:** user test report in [v1-production-scope.md](v1-production-scope.md) — broader aesthetics and copy still open. Wizard notices are the shared mono log in [campaign-wizard-preview.md](campaign-wizard-preview.md) (2026-12-01).

## Implemented

| Document | Description |
|----------|-------------|
| [burn-recipes-future-plan.md](burn-recipes-future-plan.md) | Factory v2: per-token burn amounts, `credits_per_redeem`, `burn_batch` (contract + app core **done**; A6 credit-label polish **deferred** post-prod) |
| [campaign-name-slug.md](campaign-name-slug.md) | On-chain name + slug `{slug_base}-id{N}` — **implemented**; Shadownet factory deployed |

## In progress (v1 production)

| Document | Description |
|----------|-------------|
| [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md) | Burn LCD grid/carousel shipped; responsive spacing + scroll tuning landed, device QA still open |
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | B4 — **app shipped**; verification **blocked** (wallet overlap + live RPC / E2E — §14) |
| [campaign-wizard-preview.md](campaign-wizard-preview.md) | `/create/preview` before fee — polish landed; wizard notices share one mono log on desktop and mobile; Shadownet E2E + mobile re-test open |
| [mobile-strategy.md](mobile-strategy.md) | Guided mobile flow (A5) — layout **done** 2026-11-25 (fixed shell, square controls, Pinata-first art); wallet connect **verified**; mobile `non_existing_contract` **unproven** (§2.5); device review **open** |
| [leaderboard.md](leaderboard.md) | Ranking scope still **undecided** for public v1; `/admin` ranking MVP (global + per-campaign filter) is **in app** |
| [redeem-fee-stacking-and-batch.md](redeem-fee-stacking-and-batch.md) | Creator fee + platform surcharge — §11 deployed on Shadownet (`KT1UCkH7...`); branch now includes create-time custom-fee floor guard (§12); production switch + E2E pending |
| [ui-polish-pass.md](ui-polish-pass.md) | Final visual lapidation — mobile app bar + wizard 3-column shell landed; device re-check open |

## Planned / undecided

No open specs in this bucket right now.

## Post-production

| Document | Description |
|----------|-------------|
| [burn-recipes-future-plan.md](burn-recipes-future-plan.md) §6–7 | A6 burn UI credit-label polish |

## Ecosystem (not promoted yet)

Long-term tokenomics / staking / DAO stay in plans until platform token scope is committed. Do not create `docs/architecture/ecosystem-roadmap.md` yet ([D-11](../architecture/decisions.md#d-ids)).

## Related

- [Documentation consolidation](../architecture/documentation-and-roadmap-consolidation.md)
- [Roadmap horizons](../architecture/roadmap/implementation.md)
- [Decisions](../architecture/decisions.md)

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
