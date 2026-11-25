# UI polish pass — final lapidation

**Status:** In progress — Pass 2 mobile chrome + wizard lapidation landed  
**Scope:** App UI only — overlaps, mobile structure, buttons, sizes, readability across all product surfaces  
**Depends on:** [mobile-strategy.md](mobile-strategy.md) §9, [campaign-wizard-preview.md](campaign-wizard-preview.md), [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  
**Related:** [v1-production-scope.md](v1-production-scope.md) A5 device review; production-review Sessions 03–05 (functional; this pass is visual)  
**Last updated:** 2026-11-25

Systematic visual QA before Session 06 release gate. No new features — find and fix layout friction.

**2026-09-29 mobile pass:** Subpage app bar (`title` + `secondary` below on xs); campaigns tabs full-width under bar; wizard **2-col** token grid + responsive `TokenCard`; compact “Step N of 6”; footer `min-h-11`.

**2026-11-04 wizard HUD:** Dropped the stacked Deploy toolbar on `/create/wizard`. Title and Connect are separate capsules on the brand-badge row, aligned to the inner corners of the viewport brackets. Brand badge is the home link. Campaigns list still uses `SubpageToolbar`. Device re-check open.

**2026-11-04 wizard columns:** Replaced the bottom bar and side arrows with a 3-column step shell (context / selection / decisions). On `xl+`, the left column is static and Learn more opens inside it; only the center and right columns scroll. Below `xl`, the stacked scroll is unchanged. Device re-check open.

**2026-11-25 mobile terminal:** Home and campaign share one fixed shell. Square corners, no capsules, activity log `h-32` with the option band on its base, no page scroll, no page fades, 160px previews, Pinata gateway first for mobile artwork, Burn/Redeem remounts the module. Device re-check is still open. The mobile `non_existing_contract` error is functional, not visual — [mobile-strategy.md](mobile-strategy.md) §2.5.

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
| S2 | `/burn/[id]` guided mobile | n/a | partial | Layout landed 2026-11-25; device re-check and a live campaign still open |
| S3 | `/create/wizard` steps | partial | partial | **P3** mobile stack kept; **P8** 3-column shell landed (device re-check open) |
| S4 | `/create/preview` | ☐ | ☐ | Not opened yet |
| S5 | `/campaigns` | ☐ | partial | **P5** app-bar + secondary tabs; connected re-check open |
| S6 | `/admin` | ☐ | partial | Gate screen only (no wallet) |
| S7 | Shared chrome (connect, menu, footer) | partial | partial | Covered with S0–S3 |

---

## 3. Findings log

Severity: `blocker` | `major` | `minor` | `nit`.

| ID | Surface | Severity | Issue | Status |
|----|---------|----------|-------|--------|
| P1 | S1 LCD desktop | **major** | Three panels used fixed `52vh`/`75vh`/`8vh` and clipped on laptop widths (e.g. 1280×900). | **fixed** — `useLcdPanelFit` scales uniformly; post-fix 1280×900: span 1253, no clip |
| P2 | S0/S2 mobile chrome | **major** | Burn/Redeem + action chips ~36px tall. | **fixed** — `min-h-11` / chrome `h-11`; post-test all ≥44px at 390×844 |
| P3 | S3 wizard mobile | **major** | Step rail + 4-col grid + tiny type on xs. | **fixed** — Step N of 6 + stacked step regions + responsive TokenCard + `min-h-11` actions |
| P4 | S0/S2 mobile | **minor** | Off-state used to leave a shrinking empty panel. | **partial** — the module keeps its size on and off (`#0a290a` at 55%, 2026-11-25). Guidance copy until connect is still open |
| P5 | S3/S5 chrome | **major** | Toolbar crush / awkward stack on mobile. | **fixed** — app bar Back·Title·Connect; secondary (tabs) full-width under bar on xs |
| P6 | S2 mobile | **minor** (known) | Burn/Redeem used to be pills. | **fixed** — square tabs above the module; capsules removed (2026-11-25) |
| P7 | S3 wizard desktop | **major** | Token grid jumped to 8 columns and `TokenCard` shrank the number field (`sm:min-h-0`, 10px type, native spinner inside the card button). Hard to click, clear, or type the editions ratio. | **fixed in layout** — center column uses a 3-column token grid from `sm` up (2 below that; 1 or 2 tokens keep their own row). Ratio/deposit stay on the `−` input `+` stepper. Device re-check open. |
| P8 | S3 wizard layout | **major** | Bottom action bar and side arrows competed with the step content. | **landed** — `WizardStepShell` is two columns (context / selection). Alerts and Back/Next sit in a bar under the center column only. Device re-check open. |

---

## 4. Already known (from other specs — re-verify)

| Source | Item |
|--------|------|
| mobile-strategy §2.2 | Fixed shell landed 2026-11-25: square tabs, no capsules, `h-32` activity band, no page scroll, 160px previews, Pinata-first art. Device matrix still open |
| mobile-strategy §9 | Device matrix mostly unchecked (except wallet) |
| burn-terminal-selection-ui | Device QA for grid spacing/scroll still open |
| campaign-wizard-preview | Mobile re-test of preview + restore open |

---

## 5. Work mode

1. **Pass 1 — audit:** walk S0→S7; screenshot + note findings; no drive-by refactors.
2. **Pass 2 — fix:** stakeholder-approved IDs only; keep diffs lean.
3. **Pass 3 — re-check:** mark surface ☐→☑ when criteria pass on sampled viewports.

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
