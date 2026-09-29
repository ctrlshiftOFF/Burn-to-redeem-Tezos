# UI polish pass — final lapidation

**Status:** In progress — Pass 1 (visual audit) started  
**Scope:** App UI only — overlaps, mobile structure, buttons, sizes, readability across all product surfaces  
**Depends on:** [mobile-strategy.md](mobile-strategy.md) §9, [campaign-wizard-preview.md](campaign-wizard-preview.md), [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  
**Related:** [v1-production-scope.md](v1-production-scope.md) A5 device review; production-review Sessions 03–05 (functional; this pass is visual)  
**Last updated:** 2026-09-29

Systematic visual QA before Session 06 release gate. No new features — find and fix layout friction.

---

## 1. Criteria (every surface)

| Check | Fail if |
|-------|---------|
| **Overlap** | Text, inputs, chips, chrome, or CTAs sit on top of each other or clip mid-glyph |
| **Mobile structure** | Horizontal scroll of the page; fixed chrome covers content; steps unreadable; touch targets &lt; ~44px |
| **Buttons / CTAs** | Uneven hierarchy; disabled state unclear; tap targets cramped; ghost/powered states clash |
| **Sizes** | Inconsistent padding/type scale within a surface; panels exceed viewport without intentional scroll |
| **Readability** | Low contrast on LCD green; truncated labels without tooltip; fee copy wrapping into controls |

Viewports to sample: **desktop** (≥1280), **tablet landscape** (~1024), **phone** (390×844).

---

## 2. Surfaces (audit order)

| ID | Route / surface | Desktop | Mobile | Notes |
|----|-----------------|---------|--------|-------|
| S0 | `/` home / attract | partial | partial | Off-state audited; power-on + wallet still open |
| S1 | `/burn/[id]` LCD (3-panel) | partial | n/a | **P1** clip at 1280×900 measured; need live campaign content |
| S2 | `/burn/[id]` guided mobile | n/a | partial | **P2/P6** chrome sizes; burn/redeem steps need wallet |
| S3 | `/create/wizard` steps | ☐ | partial | **P3** step rail / Connect heights |
| S4 | `/create/preview` | ☐ | ☐ | Not opened yet |
| S5 | `/campaigns` | ☐ | partial | Loading / empty state only |
| S6 | `/admin` | ☐ | partial | Gate screen only (no wallet) |
| S7 | Shared chrome (connect, menu, footer) | partial | partial | Covered with S0–S3 |

---

## 3. Findings log

Severity: `blocker` | `major` | `minor` | `nit`.

| ID | Surface | Severity | Issue | Status |
|----|---------|----------|-------|--------|
| P1 | S1 LCD desktop | **major** | Three panels used fixed `52vh`/`75vh`/`8vh` and clipped on laptop widths (e.g. 1280×900). | **fixed** — `useLcdPanelFit` scales uniformly; post-fix 1280×900: span 1253, no clip |
| P2 | S0/S2 mobile chrome | **major** | Burn/Redeem + action chips ~36px tall. | **fixed** — `min-h-11` / chrome `h-11`; post-test all ≥44px at 390×844 |
| P3 | S3 wizard mobile | **major** | Step rail buttons **25px** tall; six steps packed across 390px. Connect **34px** tall. Footer Back/Next **38px**. | open |
| P4 | S0/S2 mobile | **minor** | Off-state: empty activity + empty main panels leave large dead green space; hierarchy OK but little guidance until CONNECT. | open |
| P5 | S3/S5 chrome | **major** | `/campaigns` toolbar: with wallet connected, `flex-1 min-w-0` center crushed; Active/Yours overflow over ← Home and address (user screenshot + CDP: homeVsTabs hit). | **fixed** — mobile stacks Home\|wallet then tabs; address hidden below `sm` |
| P6 | S2 mobile | **minor** (known) | Burn/Redeem pill placement at top of shell — already flagged in mobile-strategy; still open. | open |

---

## 4. Already known (from other specs — re-verify)

| Source | Item |
|--------|------|
| mobile-strategy §2.2 | Burn/Redeem pill placement feels wrong |
| mobile-strategy §9 | Device matrix mostly unchecked (except wallet) |
| burn-terminal-selection-ui | Device QA for grid spacing/scroll still open |
| campaign-wizard-preview | Mobile re-test of preview + restore open |

---

## 5. Work mode

1. **Pass 1 — audit:** walk S0→S7; screenshot + note findings; no drive-by refactors.
2. **Pass 2 — fix:** stakeholder-approved IDs only; keep diffs lean.
3. **Pass 3 — re-check:** mark surface ☐→☑ when criteria pass on sampled viewports.

---

*Burn-to-Redeem Tezos documentation · 2026-09-29*
