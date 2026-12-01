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
| **B4** | Campaign revenue analytics (TzKT) | **In** — app shipped; verification **blocked** (wallet overlap + RPC/network verify) | [campaign-revenue-analytics.md](campaign-revenue-analytics.md) §14 |
| **A5** | Mobile shell (guided flow) | **In** — layout **done** 2026-11-25; wallet connect verified (desktop + mobile on Vercel via `octez.io`); device review and mobile `non_existing_contract` still open | [mobile-strategy.md](mobile-strategy.md) |
| **A3** | Manual E2E + production env | **In** — after features | [session-06-release-gate.md](../production-review/session-06-release-gate.md) |
| **A6** | Burn UI polish (credit labels) | **Out** — post-production | [burn-recipes-future-plan.md](burn-recipes-future-plan.md) §6–7 |
| **B1/B2** | Leaderboard | Admin-only MVP in app; public scope **undecided** for v1 | See [Leaderboard](#leaderboard-undecided) below |
| **D3** | Audit reconciliation | **Before mainnet**, not blocking Shadownet feature work — pre-deploy audit: F-1–F-5 coded; **Shadownet Factory `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (2026-07-28)**. Hygiene: material **H-1/H-3/H-4/H-9** + **RA-2/RA-3** done; **RA-1/AR-1** + **AR-2** completed 2026-07-28 (slot caps + reward backing on burn). Cosmetic **H-2/H-5…H-8 deferred**. **Rigorous audit:** AR-1/AR-2 fixed; **AR-3/AR-4/AR-5 accepted for v1** (withdraw policy, natural-end grace, fee recipients must accept tez) | [D-14](../architecture/decisions.md#d-ids), [factory-pre-deploy-audit-2026-07-20.md](../architecture/contracts/factory-pre-deploy-audit-2026-07-20.md), [rigorous audit](../architecture/contracts/factory-audit-2026-07-22.md), [hygiene backlog](../architecture/contracts/factory-hygiene-optimization-backlog-2026-07-20.md) |
| **D2** | Next 16 / Taquito 25 | **In app** (2026-12-01): Next 16.4.6, React 19.3.1, Taquito 25.2 / Beacon 4.9. Shadownet wallet re-pair after the upgrade is still open | Dependency triage doc (historical); this row |

### A6 — deferred (post-production)

Per-token credit labels (“X editions = 1 credit”) and extra redeem copy add cognitive load for creators and users. The burn/redeem **logic** is already shipped; polish is a follow-up update after release ([D-15](../architecture/decisions.md#d-ids)).

### B4 — required for v1 (verification unfinished)

Creators and admins need per-campaign TEZ revenue (creator / community / platform) derived from on-chain ops via TzKT — no product DB ([ADR-004](../architecture/decisions.md#adr-004)). This replaces the rejected Supabase analytics phase ([D-16](../architecture/decisions.md#d-ids)).

Deliverables: `tzkt-endpoint.ts`, `campaign-revenue.ts`, `GET /api/campaigns/[id]/revenue`, **Status** dropdown on `/campaigns`, admin revenue columns — **in code**.

**Not closed:** overlapping wallet double-count in Method A + unfinished Shadownet E2E verify (use a live RPC — see §14). Details: [campaign-revenue-analytics.md](campaign-revenue-analytics.md) §14.

### A5 — in progress

Mobile burn/redeem shell (**Phases C–D**) landed 2026-07-17. **Phase E** layout landed 2026-11-25: one fixed dashboard for home and campaign, square controls, activity log `h-32` with the option band on its base, no page scroll, 160px previews, Pinata-first artwork on mobile. **Wallet connect on Vercel** (desktop Temple + phone Temple) verified 2026-07-20 after pinning Beacon Matrix relays to Trilitech `octez.io` (Taquito curated map; no WalletConnect). Still open before A5 close ([D-17](../architecture/decisions.md#d-ids)): rest of **device review** (§9) and the mobile `non_existing_contract` error (§2.5 of mobile-strategy; cause unproven).

See [mobile-strategy.md](mobile-strategy.md) §2.2 and §9 for file list and open items.

---

## Build order (current)

Execute in this order. Steps are **sequential priorities**, not calendar estimates.

```text
1. B4  Campaign revenue analytics     ← code done; verify blocked (§ below + analytics §14)
2. A5  Mobile shell (Phases C → D → E)  ← layout done 2026-11-25; device review + contract error open
3. A3  Session 06 release gate (E2E + env)
─── post-production ───
4. A6  Burn UI credit-label polish
─── TBD ───
5. B1/B2  Leaderboard (scope TBD)
```

### Parallel open work (not in critical path order)

| Item | Status | Spec |
|------|--------|------|
| Wizard `/create/preview` polish + QA | Polish chunk landed; Shadownet E2E + mobile re-test open | [campaign-wizard-preview.md](campaign-wizard-preview.md) |
| Factory nomenclature redeploy (ADR-007) | **Done 2026-07-28** — `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (includes AR-1/AR-2) | [decisions.md](../architecture/decisions.md#adr-007), [deploy-shadownet.md](../guides/deploy-shadownet.md) |
| Redeem custom-fee floor hardening | **In branch** — create now enforces `F == 0` or `F >= redeem_fee_default`; redeploy still pending | [redeem-fee-stacking-and-batch.md](redeem-fee-stacking-and-batch.md) §12 |
| Refresh consolidation doc §2 / §5 / §6 / §13.3 | **Queued** — not started | [documentation-and-roadmap-consolidation.md](../architecture/documentation-and-roadmap-consolidation.md) (banner at top) |

### B4 verification blockers (detail)

1. **Overlapping wallets** — deploy config now uses distinct platform vs community (`tz1Kpg…` / `tz1QzK1…`, 2026-07-22); still need Factory **redeploy** + preferably a distinct **creator** for clean B4 Method A verify. See [campaign-revenue-analytics.md](campaign-revenue-analytics.md) §14.1.
2. **Shadownet RPC / verify** — public Teztnets RPC head can lag while the chain advances elsewhere; prefer a live tip (`rpc.tzkt.io/shadownet` or healthy alternate) for app + Temple before create → redeem → Status. See §14.2.

Do **not** treat B4 as closed until §14 checklist items are done.

### Parallel: factory nomenclature redeploy

Covered in the table above. On-chain renames (ADR-007) are in source + app; Shadownet KT1 not updated until a successful deploy.

---

## Leaderboard (undecided)

The draft spec [leaderboard.md](leaderboard.md) describes **per-campaign** ranking only. Product direction may prefer a **global platform leaderboard** instead:

| Aspect | Draft spec (`leaderboard.md`) | Product direction under review |
|--------|------------------------------|--------------------------------|
| Scope | Top participants per `campaign_id` | Global rank across all platform users |
| Creators | Not ranked | Creators included (separate or combined view) |
| Future | FA2 credits via TzKT | Integrate platform token + community rewards (Horizon C) |

**Do not implement per-campaign leaderboard** until scope is confirmed. If v1 includes ranking, write a new **global** spec first ([D-18](../architecture/decisions.md#d-ids)). ADR-003 (no custom indexer by default) and ADR-004 (TzKT) still apply.

Current state (2026-08-04): `/admin` now includes an internal **Ranking** tab (`/api/admin/leaderboard`, TzKT-based, optional `campaignId` scope). This is an admin-only operations view and does **not** finalize the public leaderboard scope decision.

---

## Shadownet feature-complete checklist

Before running the full Session 06 gate:

- [x] Create campaign with slug, multi-token burn, `credits_per_redeem`
- [x] Share `/burn/{slug}`; resolve by slug or numeric id
- [x] Desktop burn: selection grid → confirm carousel → `burn_batch`
- [x] Redeem with credits and fee
- [ ] `/campaigns` → **Status** with TEZ revenue breakdown (B4) — **UI shipped; verify blocked** ([campaign-revenue-analytics.md](campaign-revenue-analytics.md) §14)
- [ ] `/admin` revenue columns (B4) — **UI shipped; verify blocked**
- [ ] `/admin` ranking tab (B1/B2 draft) — **UI/API shipped**; public scope decision and Shadownet verify still open
- [ ] Wizard preview polish / QA — polish chunk landed; Shadownet E2E open — [campaign-wizard-preview.md](campaign-wizard-preview.md)
- [ ] Mobile guided burn/redeem flow (A5) — **layout done 2026-11-25; wallet connect verified on Vercel (desktop + mobile); device review and `non_existing_contract` still open**
- [ ] Manual E2E on Shadownet (A3)

---

## Later refinement (not started)

**Date:** 2026-11-27  
**Source:** User test report. The user tested the product that day and reported the core as working. This note does **not** close open doc items outside that report. Still open elsewhere: A5 device review, mainnet audit, and the unproven mobile `contract.non_existing_contract` issue. This refinement pass has **not** been started, except the wizard log (see [campaign-wizard-preview.md](campaign-wizard-preview.md), 2026-12-01). The user has **not** specified the other screens or strings yet.

User-reported as working on 2026-11-27: contract deployed and working; burn works; redeem works; values are correct; commands work; deploy works; images render; collections render and index; image indexing works; all values and fields work. From that test, core is done. Only these three categories remain for a later pass:

1. Aesthetic improvements
2. Textual / copy changes
3. Alerts the user thinks are not in the right places

---

## Related documents

| Document | Role |
|----------|------|
| [campaign-revenue-analytics.md](campaign-revenue-analytics.md) | B4 — open blockers §14 |
| [campaign-wizard-preview.md](campaign-wizard-preview.md) | Wizard preview status |
| [mobile-strategy.md](mobile-strategy.md) | A5 layout and phases |
| [leaderboard.md](leaderboard.md) | Draft per-campaign spec — **superseded pending global decision** |
| [implementation.md](../architecture/roadmap/implementation.md) | Horizons A–D overview |
| [README.md](README.md) | Updates index |

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
