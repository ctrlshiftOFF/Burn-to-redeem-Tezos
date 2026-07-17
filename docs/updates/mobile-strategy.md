# Mobile strategy — burn/redeem and app-wide responsive plan

**Status:** Planned — v1 required; implement **after** [campaign-revenue-analytics.md](campaign-revenue-analytics.md) (B4)  
**Scope:** app (responsive layouts for `/`, `/burn/[campaign_id]`, related UX)  
**Depends on:** [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md) — **complete**; [campaign-revenue-analytics.md](campaign-revenue-analytics.md) — **B4 first** (v1 build order)  
**Related:** Horizon A5; [v1-production-scope.md](v1-production-scope.md)  
**ADR:** D-04

The burn-to-redeem **core experience** (`CampaignInterface` / `LcdTerminalLayout`) is designed for desktop: three side-by-side panels sized with `vh` units. On phone portrait it is effectively unusable (panels overflow and clip). Other routes (`/create`, `/campaigns`, `/admin`) already use scrollable columns and Tailwind breakpoints.

This document defines breakpoints, layout variants, the mobile equivalent of the DOS terminal, aesthetic direction, and **implementation order** relative to [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md).

---



## 1. Goals


| Goal                              | Approach                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| Usable burn/redeem on phone       | New mobile layout: single-panel, guided flow                                         |
| Keep desktop “machine” experience | Retain `LcdTerminalLayout` (3 panels) on large / tablet landscape                    |
| Reuse existing logic              | `use-burn-redeem-state.ts`, `terminal-commands.ts`, `terminal-messages.ts` unchanged |
| Contemporary mobile UI            | Smartphone-native chrome; keep LCD green, mono type, terminal copy                   |
| Sensible build order              | Desktop burn grid + carousel first; mobile shell second                              |


Non-goals for v1 mobile: full typed terminal as primary UI; pixel-perfect iPad portrait three-panel layout; rewriting the create wizard from scratch.

---



## 2. Current state audit



### 2.1 Broken on mobile (blocker)

`LcdTerminalLayout` renders three panels in a horizontal row:

```text
flex-row + gap-[8vh]
ControlPanel  h-[75vh] w-[52vh] flex-shrink-0
BurnPanel     h-[75vh] w-[52vh] flex-shrink-0
RedeemPanel   h-[75vh] w-[52vh] flex-shrink-0
```

Approximate horizontal space required: **~172vh** (3 × 52vh + gaps). A typical phone (~390px wide) cannot display this; `overflow-hidden` on the container **clips** content instead of scrolling.

`vh`-based **width** is also unreliable on mobile (iOS Safari dynamic toolbar, `100vh` quirks). Artwork caps like `min(34vh, 260px)` need `dvh` or viewport-aware tokens on mobile.

### 2.2 Already reasonable on mobile


| Route              | Notes                                                               |
| ------------------ | ------------------------------------------------------------------- |
| `/create` (wizard) | `max-w-4xl`, vertical scroll, responsive token grids (`sm:`, `md:`) |
| `/campaigns`       | List + scroll, `max-w-4xl`                                          |
| `/admin`           | Responsive grids                                                    |
| `AppChrome`        | HUD header; some `sm:` spacing on corner brackets                   |
| Wallet (Beacon)    | Mobile wallet apps via deep link                                    |




### 2.3 Architecture already prepared


| Asset                                                           | Role                                                            |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `terminal-commands.ts`                                          | Command dispatch — UI-agnostic; reusable from buttons or sheets |
| `terminal-messages.ts`                                          | Copy — shared across desktop and mobile                         |
| `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` | Same                                                            |
| `use-burn-redeem-state.ts`                                      | All burn/redeem state and timelines                             |
| `layouts/index.ts`                                              | Comment: future `MinimalLayout` export                          |


The **brain** is mobile-ready; the **body** (3-panel layout) is not.

---



## 3. Closed decisions


| Topic                    | Decision                                                                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mobile navigation**    | **Guided flow** as default (burn select → burn confirm → redeem). Optional shortcuts to jump steps when user already has credits — not three equal tabs always visible        |
| **Tablet landscape**     | **Three panels** — same as desktop (`LcdTerminalLayout`), when viewport is wide enough                                                                                        |
| **Terminal on mobile**   | **Not** a primary operator panel. DOS/shell culture fits PC; mobile uses activity feed + action chips + sheets. Advanced users may open a bottom sheet with log + typed input |
| **Mobile aesthetic**     | **Contemporary smartphone** UI (cards, thumb zone, cleaner chrome). Keep essence: LCD green (`#65ff63`), monospace, uppercase labels, terminal wording, artwork scanlines     |
| **Implementation order** | **First:** [campaign-revenue-analytics.md](campaign-revenue-analytics.md) (B4, v1). **Then:** mobile layout shell (A5 Phases C–E). Desktop burn grid is done ([burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)). |


---



## 4. Layout strategy — two skins, one brain

```text
CampaignInterface
  └── useBurnRedeemState (shared)
        ├── LcdTerminalLayout       ← desktop + tablet landscape
        └── MobileTerminalLayout    ← phone (+ optional tablet portrait)
```

Selection by breakpoint (tune after device testing):


| Viewport                                                | Layout                                                  |
| ------------------------------------------------------- | ------------------------------------------------------- |
| Phone portrait                                          | `MobileTerminalLayout` — guided flow                    |
| Phone landscape                                         | Guided flow (compact); avoid cramming 3 panels          |
| Tablet portrait                                         | Guided flow or simplified two-column — **test on iPad** |
| **Tablet landscape / desktop (≥ lg or md + landscape)** | `LcdTerminalLayout` — 3 panels                          |


Suggested starting breakpoint: `lg` **(1024px)** for three panels, with optional `(orientation: landscape) and (min-width: 768px)` for iPad. Panel width may need a tablet scale (e.g. `w-[40vh]` instead of `52vh`) so three panels fit at 1024px.

### 4.1 Desktop / tablet landscape (unchanged concept)

```
┌──────────┬──────────┬──────────┐
│ CONTROL  │   BURN   │  REDEEM  │
│ terminal │  module  │  module  │
│  ON/OFF  │   BURN   │  REDEEM  │
└──────────┴──────────┴──────────┘
```



### 4.2 Mobile — guided flow (primary)

```
┌─────────────────────────┐
│  BRN    [logo]    RDM   │  AppChrome HUD
├─────────────────────────┤
│  BURN ──●── REDEEM      │  step indicator (not 3 equal tabs)
├─────────────────────────┤
│                         │
│   active step content   │
│   (grid / carousel /    │
│    reward preview)      │
│                         │
├─────────────────────────┤
│  [ primary CTA ]        │  CONTINUE / BURN / REDEEM
└─────────────────────────┘
```

**Steps map to existing state:**


| Step           | UI                                                                           | Hook / state                       |
| -------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| Burn — select  | Selection grid ([burn-terminal-selection-ui](burn-terminal-selection-ui.md)) | `burnSelectionPhase === 'select'`  |
| Burn — confirm | Confirm carousel                                                             | `burnSelectionPhase === 'confirm'` |
| Redeem         | Reward preview + credits                                                     | `canRedeem`, `doRedeem`            |


Auto-advance hints (optional): after successful burn, focus redeem step; if user has credits on load, allow jumping to redeem via chip or step indicator tap.

**Optional shortcuts (not primary tabs):** overflow menu or tappable step labels to jump to Redeem when `hasRedeemCredits`, or back to Burn — avoids fighting the guided narrative.

---



## 5. Terminal on mobile — cultural equivalent

On PC, the control panel is **DOS / BBS / shell**: typed commands (`STATUS`, `BATCH`, `HELP`), boot theatre, `>` prompt. That fits keyboard + wide screen.

On mobile, a full operator terminal is poor UX (keyboard covers half the screen; typing is friction). The **equivalent** keeps terminal **voice** without terminal **chrome**:


| Desktop (today)                       | Mobile (target)                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| Scrolling log in control panel        | **Activity feed** — monospace, green on dark; collapsible strip or section above CTA  |
| Typed commands                        | **Action chips** — `STATUS`, `GUIDE`, `BATCH` trigger same `runTerminalCommand` paths |
| `BATCH` via terminal prompt           | Bottom sheet or modal: “How many redeems?” with stepper                               |
| Boot sequence (`VERIFYING HARDWARE…`) | Keep — short scripted sequence works on any screen                                    |
| Physical ON/OFF knob                  | Header toggle or first-run “Power on” — less literal hardware                         |
| `ERROR:` / `ACTION:` lines            | Inline banner or toast — same copy from `terminal-errors.ts`                          |
| Y/N confirm prompts                   | Native-style dialog or sheet                                                          |


**Advanced / power users:** icon `>_` or “Advanced” opens a **bottom sheet** with full log + optional text input for commands not exposed as chips.

**What stays shared:** `terminal-commands.ts`, `terminal-messages.ts`, `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` — only the **invocation surface** changes (tap vs type).

Casual users complete burn/redeem with **buttons only** (as today on desktop, except batch). Batch on mobile uses sheet + stepper, not typed `BATCH`.

---



## 6. Aesthetic — desktop machine vs mobile app


| Keep (both)                         | Desktop only                                     | Mobile evolution                                   |
| ----------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| LCD green palette, dark backgrounds | Zinc chassis, corner “screws”, 3 physical panels | Flatter cards, moderate radius                     |
| Monospace labels, UPPERCASE CTAs    | Round BURN/REDEEM/ON-OFF knobs                   | Pill or rectangular CTAs in thumb zone             |
| Scanlines / tint on **artwork**     | Heavy panel shake, cable canvas prominence       | Lighter structural glitch; optional reduced cables |
| Boot / typewriter moments           | Full `CablesCanvas` animation                    | Reduced motion / static cables on low-end          |
| Terminal copy                       | Literal DOS panel layout                         | “App that speaks terminal”                         |


Desktop remains the **physical installation** fantasy. Mobile is a **native-feeling variant** of the same product — not a different brand.

---



## 7. Component and performance notes



### 7.1 Reuse from burn-terminal-selection-ui

Build grid, carousel, and token cell **without hard-coded** `vh` **widths** where possible so mobile adaptation is cheaper:


| Component               | Desktop                | Mobile                          |
| ----------------------- | ---------------------- | ------------------------------- |
| `burn-selection-grid`   | Inside burn panel slot | Full-width step in guided flow  |
| `burn-confirm-carousel` | Inside burn panel      | Same; swipe is natural on touch |
| Stepper `−` / `+`       | Below cell             | **Min 44×44px** touch targets   |




### 7.2 Mobile-specific work


| Item                           | Action                                                                    |
| ------------------------------ | ------------------------------------------------------------------------- |
| `CablesCanvas`                 | Disable or simplify below breakpoint / `prefers-reduced-motion`           |
| Panel sizing                   | `h-full w-full min-h-0` flex children; prefer `dvh` over `vh` for heights |
| Safe area                      | `env(safe-area-inset-*)` for HUD, CTA bar, sheets                         |
| `isCollapsed` (post-sign burn) | Revisit — lateral collapse meaningless on single-panel                    |
| `TxConfirmDialog`              | Verify narrow screens                                                     |
| Wizard                         | Minor: `grid-cols-3` on xs, keyboard vs sticky footer                     |




### 7.3 New files (planned)

```text
src/components/campaign-interface/
├── campaign-interface.tsx          # choose layout by breakpoint
└── layouts/
    ├── lcd-terminal/               # existing desktop
    └── mobile-terminal/
        ├── index.tsx               # MobileTerminalLayout
        ├── guided-step-header.tsx  # BURN ● REDEEM indicator
        ├── activity-feed.tsx       # log strip / collapsible
        ├── action-chips.tsx        # STATUS, GUIDE, BATCH, …
        └── advanced-terminal-sheet.tsx  # optional log + input
```

---



## 8. Implementation phases

```text
Phase A — Desktop burn UI (prerequisite)  ✅ DONE
  burn-terminal-selection-ui.md
  grid + carousel + burn-panel refactor

Phase B — Mobile strategy (this document)
  decisions recorded; no code required

Phase B4 — Campaign revenue analytics (v1, before mobile)  ← current priority
  campaign-revenue-analytics.md
  tzkt-endpoint + creator/admin revenue UI

Phase C — Mobile layout shell
  MobileTerminalLayout, guided flow, activity feed + chips
  breakpoint wiring in campaign-interface.tsx

Phase D — Adapt burn/redeem to mobile shell
  plug in burn grid + carousel; mobile redeem view
  tablet landscape → LcdTerminalLayout

Phase E — Polish
  touch targets, dvh/safe-area, cables perf, wizard xs grids
```

**Phase A is complete.** Implement **B4** before Phases C–E ([v1-production-scope.md](v1-production-scope.md)).

---



## 9. Manual test matrix (mobile)



### Guided flow

- [ ] Wallet connect on phone (Beacon → wallet app → return)
- [ ] Power / boot sequence readable without horizontal scroll
- [ ] Burn select grid: tap, stepper, CONTINUE
- [ ] Burn confirm carousel: swipe, BURN
- [ ] Activity feed shows burn progress and errors
- [ ] Redeem step: credits, fee, REDEEM
- [ ] Batch redeem via sheet (not typed terminal)
- [ ] Jump to redeem when credits already exist (shortcut)



### Tablet

- [ ] iPad landscape: three panels visible and usable
- [ ] iPad portrait: guided flow (or documented fallback)



### Regression desktop

- [ ] Three-panel layout unchanged after `lg`
- [ ] Typed terminal still works on desktop
- [x] Burn grid + carousel on desktop (Phase A — [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md))

---



## 10. Open questions (resolve during implementation)


| Item                          | Notes                                                      |
| ----------------------------- | ---------------------------------------------------------- |
| Exact breakpoint for 3 panels | Start `lg`; validate iPad 1024 landscape with `52vh` width |
| Tablet portrait               | Guided only vs experimental 2-column — device test         |
| Activity feed default         | Always visible vs collapsed — A/B on real campaigns        |
| Advanced terminal sheet       | Ship in v1 mobile or defer                                 |
| Home `/` simulation           | Same mobile layout as `/burn/[id]`                         |


---



## Summary of file changes (when implemented)


| Phase | Files                                                                                        | Status   |
| ----- | -------------------------------------------------------------------------------------------- | -------- |
| A     | `burn/*`, `burn-panel.tsx` — [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  | **Done** |
| C–D   | `layouts/mobile-terminal/*`, `campaign-interface.tsx`, possible `use-layout-variant.ts` hook | Planned  |
| E     | `cables-canvas.tsx`, `app-chrome.tsx`, wizard steps, `tx-confirm-dialog.tsx`                 | Planned  |


---

*See also: [burn-redeem structure](../reference/burn-redeem-structure.md), [burn-terminal-selection-ui](burn-terminal-selection-ui.md), [product features*](../product/README.md)