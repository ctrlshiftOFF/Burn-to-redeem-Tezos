# Campaign wizard preview (`/create/preview`)

**Status:** In progress — first pass shipped; polish / QA unfinished  
**Scope:** App only (`/create/wizard` → `/create/preview`); no contract changes  
**Depends on:** Wizard form data + `sessionStorage` draft  
**Related:** [campaign-name-slug.md](campaign-name-slug.md) (name/slug in draft); [v1-production-scope.md](v1-production-scope.md)  
**Last updated:** 2026-07-17

Lets the creator **see the full burn/redeem UI** with the real tokens and settings chosen in the wizard **before** paying the platform fee and calling `create_and_deposit`. Preview is local only — **not** a shareable live link.

---

## 1. Closed decisions

| Topic | Decision |
|-------|----------|
| Where | Dedicated route `/create/preview` (full viewport, same `CampaignInterface` as `/burn/[id]`) — not an in-wizard modal |
| Data | Real wizard selections (burn tokens, reward, limits, fee, name/slug) — no mock placeholders |
| Share | No public link while draft-only; share X/Twitter only after on-chain create |
| On-chain | Burn/redeem actions blocked in preview mode |

---

## 2. What is implemented (first pass)

| Piece | Path |
|-------|------|
| Draft lib | `src/lib/campaign-preview-draft.ts` (`sessionStorage`) |
| Preview page | `src/app/create/preview/page.tsx` |
| Banner | `src/components/campaign-preview-banner.tsx` |
| Wizard entry | Review step → **Preview** button |
| Props | `CampaignProps.isPreview` — blocks on-chain burn/redeem |

Committed as part of the wizard preview work (~2026-07-15). Product/architecture indexes currently mention the route; this doc is the status tracker.

---

## 3. Still open (not finished)

| Item | Notes |
|------|-------|
| End-to-end QA | Full pass: wizard → Preview → back → Create on Shadownet |
| UX polish | Banner copy, empty/missing draft states, held-token quantities edge cases |
| Mobile | Preview uses same layout switch as burn page once A5 is stable — re-test on phone |
| Share to X after create | Discussed with preview work; **not** part of draft preview; optional post-create CTA still TBD |

Work paused when focus moved to B4 / A5 / contract nomenclature. Resume from this checklist.

---

## 4. Related

- [product/README.md](../product/README.md) — create flow overview
- [flow-ui-factory.md](../architecture/flow-ui-factory.md) — `/create/preview` row
- [session-03-wizard.md](../production-review/session-03-wizard.md) — production-review audit (separate from this feature)

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
