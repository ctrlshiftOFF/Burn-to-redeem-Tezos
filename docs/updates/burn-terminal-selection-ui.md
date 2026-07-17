# Burn terminal — selection grid and confirm carousel

**Status:** Implemented (desktop Phase A) — automated checks pass; manual wallet QA pending  
**Scope:** app (LCD burn panel UI under `burn/`)  
**Depends on:** —  
**Related:** [mobile-strategy.md](mobile-strategy.md) (mobile after this), [burn-recipes-future-plan.md](burn-recipes-future-plan.md)  
**ADR:** D-05

The burn module has two user-facing phases today: **select** tokens from the wallet, then **confirm** before pressing the red BURN button. This update replaces the vertical list (select) and the stacked-card preview (confirm) with layouts that match how users browse visual assets elsewhere: an Instagram-style grid for selection and a swipeable carousel for review.

---

## 1. Goals

| Goal | Approach |
|------|----------|
| Visual token browsing in select phase | Dynamic grid (1–9 tokens) or 3-column scroll (10+) |
| Clear per-token review before burn | One large artwork per slide; swipe + arrow navigation |
| Keep existing burn flow | `burnSelectionPhase` (`select` \| `confirm`), CONTINUE / BACK, BURN button unchanged |
| Reuse LCD aesthetic | `MediaImage`, green overlay, scanlines — same as current panels |
| Minimal new dependencies | CSS grid + `framer-motion` drag for swipe (already in project) |

Non-goals for v1: responsive breakpoints beyond fixed LCD dimensions; prominent token name/ID in selection cells; carousel auto-play; changes to `use-burn-redeem-state.ts`.

---

## 2. Current vs target

### 2.1 Selection phase (`burnSelectionPhase === 'select'`)

| Aspect | Current | Target |
|--------|---------|--------|
| Layout | Vertical scrollable list | Instagram-style grid |
| Thumbnail | 48×48 px in a row | Cell fills grid slot; hero size when only 1 token |
| Metadata | Name, `#id`, collection on every row | Low priority — omit in v1; optional `showMetadata` flag for later |
| Quantity | Number input on the **right** of the row | **Stepper `−` / `+`** below thumbnail when selected and `quantity > 1` |
| Data source | `effectiveBurnTokens` | Same |

### 2.2 Confirm phase (`burnSelectionPhase === 'confirm'`)

| Aspect | Current | Target |
|--------|---------|--------|
| Layout | All tokens stacked with 6px offset (deck of cards) | **Carousel** — one token large per slide |
| Navigation | None | Swipe touch + `‹` `›` buttons; `2 / 5` indicator |
| Single token | Stacked in square container | Hero view (same size as redeem panel); no arrows |
| Title | Aggregate (`3 TOKENS SELECTED`) | Per-slide title (`TOKEN #42` or name); aggregate summary stays in status bar |
| Burn animation | `animate-fragment-out` on shared container | Fragment active slide only (v1) |

---

## 3. Selection grid layout

Layout is driven by **wallet token count** (`effectiveBurnTokens.length`), not selected count.

| Token count | Columns | Rows | Notes |
|-------------|---------|------|-------|
| 0 | — | — | `NO TOKENS AVAILABLE` (unchanged copy) |
| 1 | 1 | 1 | **Hero** — large cell, same max size as redeem (`min(34vh, 260px)`) |
| 2 | 2 | 1 | Side by side |
| 3 | 3 | 1 | Single row |
| 4–6 | 3 | 2 | Up to 3 per row |
| 7–9 | 3 | 3 | Three rows, no scroll |
| 10+ | 3 | ∞ | **Scroll** — fixed 3 columns, `overflow-y-auto` on grid container |

### 3.1 Layout helper

Pure function in `burn-grid-layout.ts` (unit-tested):

```typescript
export function getSelectionGridLayout(tokenCount: number) {
  if (tokenCount <= 0) return { cols: 1, rows: 1, variant: 'empty' as const }
  if (tokenCount === 1) return { cols: 1, rows: 1, variant: 'hero' as const }
  if (tokenCount === 2) return { cols: 2, rows: 1, variant: 'grid' as const }
  if (tokenCount <= 9) {
    return { cols: 3, rows: Math.ceil(tokenCount / 3), variant: 'grid' as const }
  }
  return { cols: 3, rows: null, variant: 'scroll' as const }
}
```

---

## 4. Selection cell (`burn-token-cell.tsx`)

Vertical cell: artwork on top, controls below.

```
┌─────────────┐
│             │
│  thumbnail  │
│             │
├─────────────┤
│  [ − ] 3 [ + ]  │  ← only when selected AND quantity > 1
└─────────────┘
```

### 4.1 Selection interaction

- **Tap cell** → `toggleBurnToken(token)` (existing hook action).
- **Selected state** → `border-[#65ff63] bg-[#1a5f1a]`.
- **Unselected** → `border-[#1a8f1a]/40`, hover styles as today.

### 4.2 Quantity stepper

Visible when: `isSelected && (token.quantity ?? 1) > 1`.

| Rule | Value |
|------|--------|
| `min` | `burnAmountByTokenId[token.id] ?? burnAmount ?? 1` |
| `max` | `token.quantity ?? 1` |
| Step | Same as `min` (e.g. if 2 editions = 1 credit, step by 2) |
| Actions | `−` / `+` call `updateBurnTokenAmount(token.id, newAmount)` |
| Event handling | `stopPropagation` on stepper container so adjust does not toggle selection |
| Single edition | No stepper; amount fixed at 1 on select |

Do not duplicate a corner `xN` badge when the stepper shows the count.

### 4.3 Metadata

- v1: do not render name or `#id` (space is tight on the LCD).
- Add optional `showMetadata?: boolean` for post-implementation visual testing.

### 4.4 LCD overlays (unchanged)

- `MediaImage` with `mix-blend-screen`
- Green color overlay (`opacity-30 mix-blend-color`)
- Scanline gradient

---

## 5. Confirm carousel (`burn-confirm-carousel.tsx`)

### 5.1 Behaviour

| Selected count | UI |
|----------------|-----|
| 0 | Not shown (`showPreview` requires `length > 0`) |
| 1 | Hero artwork; no arrows or slide indicator |
| 2+ | One slide per `SelectedBurnItem`; swipe + `‹` `›`; `currentIndex + 1 / total` |

### 5.2 Slide content

- Large artwork: `max-h-[min(34vh,260px)] max-w-[min(34vh,260px)]`, `object-contain` (match `redeem-panel.tsx`).
- Title per slide: token name or `TOKEN #${id}`.
- Badge `xN` when `amount > 1`.
- LCD overlays on artwork.

### 5.3 Navigation

- **Swipe:** `framer-motion` `drag="x"` with threshold / velocity to advance index.
- **Buttons:** `‹` `›` as fallback (keyboard and accessibility).
- **State:** `currentIndex` local to carousel; reset to `0` when `items` changes or on entering confirm.
- **Responsive:** defer fine-tuning; v1 uses fixed LCD dimensions.

### 5.4 Burn animation

- Apply `animate-fragment-out` and particle burst to the **active slide** only (v1).
- Future enhancement: stagger fragment across all slides.

### 5.5 Status bar (unchanged logic)

Top bar keeps aggregate text, e.g. `3 TOKENS (5 EDITIONS) 5 CREDITS`. Per-slide title is supplementary detail inside the carousel area.

---

## 6. File structure

```
src/components/campaign-interface/layouts/lcd-terminal/
├── burn-panel.tsx                 # Thin orchestrator: bar, BURN, boot states
└── burn/
    ├── burn-grid-layout.ts        # getSelectionGridLayout + tests
    ├── burn-token-cell.tsx        # Thumbnail + stepper + LCD chrome
    ├── burn-selection-grid.tsx    # Select phase
    └── burn-confirm-carousel.tsx  # Confirm phase
```

`burn-panel.tsx` conditional tree (target):

```text
burnedDisplayPhase === 'gone'     → gone message
burnSelectionPhase === 'confirm'  → BurnConfirmCarousel
showTokenSelect                   → BurnSelectionGrid
else                              → wallet / boot / landing states
```

---

## 7. What does not change

| Layer | Reason |
|-------|--------|
| `use-burn-redeem-state.ts` | `toggleBurnToken`, `updateBurnTokenAmount`, `burnSelectionPhase`, `startProcess` unchanged |
| `terminal-commands.ts` / messages | No new commands |
| Redeem panel | Out of scope |
| Factory / API | Presentation only |

Wizard `TokenCard` (`step-burn-tokens.tsx`) remains separate; terminal cells follow the same *idea* (image + quantity below) but use LCD styling and dynamic grid layout.

---

## 8. Implementation order

1. `burn-grid-layout.ts` + `burn-grid-layout.test.ts`
2. `burn-token-cell.tsx`
3. `burn-selection-grid.tsx` — replace list block (~lines 330–386 in current `burn-panel.tsx`)
4. `burn-confirm-carousel.tsx` — replace stacked preview (~lines 252–328)
5. Refactor `burn-panel.tsx` to delegate; remove duplicated markup
6. Manual QA (see checklist below)

---

## 9. Manual test checklist

### Selection grid

- [ ] 1 token in wallet — hero cell fills panel appropriately
- [ ] 2 tokens — two equal columns
- [ ] 3 tokens — single row of three
- [ ] 6 tokens — two rows of three
- [ ] 10+ tokens — three columns, vertical scroll inside LCD
- [ ] Tap selects / deselects; selected border visible
- [ ] Multi-edition token: stepper appears when selected; `−` / `+` respect min and max
- [ ] Tapping stepper does not deselect token
- [ ] CONTINUE disabled when nothing selected; enabled with selection
- [ ] Status bar shows credit total while selecting

### Confirm carousel

- [ ] 1 selected token — large preview, no navigation chrome
- [ ] 3+ selected — swipe changes slide; arrows work at edges
- [ ] Indicator shows correct `n / total`
- [ ] BACK returns to select grid with selection preserved
- [ ] Red BURN only in confirm phase; fragment animation on active slide
- [ ] Post-burn `ITEM BURNED` state unchanged

### Regression

- [ ] Boot, wallet disconnect, landing attract modes unchanged
- [ ] Over-burn warning dialog still works
- [ ] Severe glitch / shake / offset effects still apply to grid and carousel

---

## 10. Follow-ups (post v1)

| Item | Notes |
|------|-------|
| `showMetadata` on cells | Enable name or `#id` after visual testing on real campaigns |
| Responsive LCD sizes | Adjust `vh` caps for small viewports |
| Carousel keyboard | Optional `ArrowLeft` / `ArrowRight` on focus |
| Fragment all slides | Staggered burn animation across carousel |
| Extract shared hero frame | Shared between redeem panel and burn confirm if duplication grows |

---

## Summary of file changes

| File | Change |
|------|--------|
| `burn/burn-grid-layout.ts` | **New** — layout math |
| `burn/burn-grid-layout.test.ts` | **New** — unit tests |
| `burn/burn-token-cell.tsx` | **New** — cell + stepper |
| `burn/burn-selection-grid.tsx` | **New** — select phase UI |
| `burn/burn-confirm-carousel.tsx` | **New** — confirm phase UI |
| `burn-panel.tsx` | **Refactor** — delegate to subcomponents |

---

*See also: [burn-redeem structure](../reference/burn-redeem-structure.md), [burn-recipes future plan](burn-recipes-future-plan.md)*
