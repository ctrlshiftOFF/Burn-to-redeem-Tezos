# Burn terminal — selection grid and confirm carousel

**Status:** In progress (device QA still open)  
**Scope:** app — LCD burn panel under `src/components/campaign-interface/layouts/lcd-terminal/burn/`  
**Depends on:** —  
**Related:** [mobile-strategy.md](mobile-strategy.md) (A5 — mobile shell layout done 2026-11-25; device review open)  
**ADR:** [D-05](../architecture/decisions.md#d-ids)  
**Last updated:** 2026-11-25 (mobile selection is a separate 3-column grid; confirm carousel unchanged)

The burn module has two user-facing phases: **select** tokens from the wallet, then **confirm** before pressing the red BURN button. Desktop LCD uses an Instagram-style **selection grid** and a swipeable **confirm carousel** (replacing the former vertical list and stacked-card preview).

---



## 1. Goals (met)


| Goal                                  | Approach                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| Visual token browsing in select phase | Dynamic Instagram-style grid by token count                                           |
| Clear per-token review before burn    | One large artwork per slide; swipe + arrow navigation                               |
| Keep existing burn flow               | `burnSelectionPhase` (`select` | `confirm`), CONTINUE / BACK, BURN button unchanged |
| Reuse LCD aesthetic                   | LCD panel chrome with neutral (untinted) burn artwork                                |
| Minimal new dependencies              | CSS grid + `framer-motion` drag for swipe (already in project)                      |


**Out of scope (v1):** prominent token name/ID in selection cells; carousel auto-play; changes to `use-burn-redeem-state.ts`.

---



## 2. As built



### 2.1 Selection phase (`burnSelectionPhase === 'select'`)


| Aspect      | Implementation                                                       |
| ----------- | -------------------------------------------------------------------- |
| Layout      | `BurnSelectionGrid` — Instagram-style grid via `getBurnGridLayout()`. Mobile (`touchFriendly`) always uses 3 columns, fills the module, and keeps the status bar at the top. |
| Thumbnail   | Cell fills grid slot; hero size when only 1 token on desktop. Mobile cells stay in the 3-column grid. |
| Metadata    | Omitted in v1 (`showMetadata` not enabled)                           |
| Quantity    | Stepper `−` / `+` on image overlay with `selected/available` counter (e.g. `1/50`), square corners, and edge-aligned controls |
| Artwork tint | No phosphor blend/overlay on burn images (selection + confirm)          |
| Data source | `effectiveBurnTokens` (unchanged)                                    |




### 2.2 Confirm phase (`burnSelectionPhase === 'confirm'`)


| Aspect         | Implementation                                                        |
| -------------- | --------------------------------------------------------------------- |
| Layout         | `BurnConfirmCarousel` — one token large per slide                     |
| Navigation     | Swipe (`framer-motion` drag) + `‹` `›` buttons; `n / total` indicator |
| Single token   | Hero view; no arrows                                                  |
| Title          | Per-slide (`TOKEN #id` or name); aggregate summary in status bar      |
| Burn animation | `animate-fragment-out` on active slide only                           |




### 2.3 Orchestration (`burn-panel.tsx`)

```text
burnedDisplayPhase === 'gone'     → gone message
burnSelectionPhase === 'confirm'  → BurnConfirmCarousel
showTokenSelect                   → BurnSelectionGrid
else                              → wallet / boot / landing states
```

Hook layer (`use-burn-redeem-state.ts`), terminal commands, and redeem panel were **not** changed.

---



## 3. Selection grid layout

Layout is driven by **wallet token count** (`effectiveBurnTokens.length`).


| Token count | Columns | Rows | Notes |
| ----------- | ------- | ---- | ----- |
| 0 | — | — | `NO TOKENS AVAILABLE` |
| 1 | 1 | 1 | **Hero** — `min(34vh, 260px)` |
| 2 | 2 | 1 | Side by side |
| 3 | 3 | 1 | Single row |
| 4–6 | 3 | 2 | Up to 3 per row |
| 7–9 | 3 | 3 | Three rows |
| 10+ | 3 | ∞ | Vertical scroll |


Helper: `getBurnGridLayout(tokenCount)` in `burn-grid-layout.ts` (unit-tested). Returns `{ columns, rows, variant }` where `variant` is `empty`  `hero`  `grid`  `scroll`.

**Desktop only.** Mobile (`touchFriendly`) ignores this table. Selection always uses 3 columns, with gap and a visible border, under a status bar that sits flush at the top of a full-width module. The confirm carousel was not restyled: on mobile it stays in a 160px frame and tries `https://gateway.pinata.cloud/ipfs/<cid>` before the Objkt CDN. See [mobile-strategy.md](mobile-strategy.md).

---



## 4. File structure (shipped)

```
src/components/campaign-interface/layouts/lcd-terminal/
├── burn-panel.tsx                 # Orchestrator: bar, BURN, boot states
└── burn/
    ├── burn-grid-layout.ts        # getBurnGridLayout + tests
    ├── burn-grid-layout.test.ts
    ├── burn-token-cell.tsx        # Thumbnail + stepper + LCD chrome
    ├── burn-selection-grid.tsx    # Select phase
    └── burn-confirm-carousel.tsx  # Confirm phase
```


| File                             | Status                                  |
| -------------------------------- | --------------------------------------- |
| `burn/burn-grid-layout.ts`       | Shipped                                 |
| `burn/burn-grid-layout.test.ts`  | Shipped                                 |
| `burn/burn-token-cell.tsx`       | Shipped                                 |
| `burn/burn-selection-grid.tsx`   | Shipped                                 |
| `burn/burn-confirm-carousel.tsx` | Shipped                                 |
| `burn-panel.tsx`                 | Refactored — delegates to subcomponents |


Wizard `TokenCard` (`step-burn-tokens.tsx`) remains separate; terminal cells use LCD styling and dynamic grid layout.

---



## 5. Implementation checklist

- [x] `burn-grid-layout.ts` + `burn-grid-layout.test.ts`
- [x] `burn-token-cell.tsx`
- [x] `burn-selection-grid.tsx`
- [x] `burn-confirm-carousel.tsx`
- [x] `burn-panel.tsx` refactor
- [ ] Manual wallet QA on Shadownet (optional regression pass before mainnet)

---



## 6. Manual QA (optional regression)

Use when validating a release or after burn-flow changes.

### Selection grid

- [ ] 1 token — hero cell
- [ ] 2–3 tokens — expected column layout
- [ ] 6 tokens — two rows of three
- [ ] 10+ tokens — three columns with vertical scroll
- [ ] Tap selects / deselects; stepper respects min/max; stepper does not toggle selection
- [ ] CONTINUE / status bar credits



### Confirm carousel

- [ ] 1 token — hero, no navigation chrome
- [ ] 3+ tokens — swipe, arrows, `n / total`
- [ ] BACK preserves selection; BURN fragment on active slide
- [ ] Post-burn `ITEM BURNED` unchanged



### Regression

- [ ] Boot, wallet disconnect, landing attract modes
- [ ] Over-burn warning dialog
- [ ] Glitch / shake / offset effects on grid and carousel

---



## 7. Follow-ups (not started)


| Item                    | Notes                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `showMetadata` on cells | Name or `#id` after visual testing                                                  |
| Responsive LCD sizes    | Desktop `vh` caps only. The phone shell is a separate layout and landed 2026-11-25 — see [mobile-strategy.md](mobile-strategy.md) |
| Carousel keyboard       | `ArrowLeft` / `ArrowRight` on focus                                                 |
| Fragment all slides     | Staggered burn animation                                                            |
| Shared hero frame       | Deduplicate with redeem panel if needed                                             |
| Horizon A6              | Credit label polish — [burn-recipes-future-plan.md](burn-recipes-future-plan.md)    |


---

*See also: [burn-redeem structure](../reference/burn-redeem-structure.md), [flow-ui-factory.md*](../architecture/flow-ui-factory.md)

*Burn-to-Redeem Tezos documentation · 2026-11-25*