# Mobile strategy — burn/redeem and app-wide responsive plan

**Status:** In progress — Phases **C–D** done; **Phase E** UI shell largely landed; **device review** + **wallet connect on Vercel (esp. mobile)** still open  
**Scope:** app (responsive layouts for `/`, `/burn/[campaign_id]`, related UX)  
**Depends on:** [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md) — **complete**; [campaign-revenue-analytics.md](campaign-revenue-analytics.md) — app shipped, verify blocked (B4)  
**Related:** Horizon A5; [v1-production-scope.md](v1-production-scope.md)  
**ADR:** D-04  
**Last updated:** 2026-07-20 (Phase E polish + Beacon default pairing flow restored)

The burn-to-redeem **core experience** (`CampaignInterface`) now switches between `LcdTerminalLayout` (desktop / tablet landscape) and `MobileTerminalLayout` (phone portrait and narrow viewports). Desktop still uses three side-by-side panels sized with `vh` units; mobile uses a single-panel guided flow.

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



### 2.1 Desktop layout (unchanged)

`LcdTerminalLayout` still renders three panels in a horizontal row at `lg` (1024px) or tablet landscape (768px + landscape). Unchanged on large viewports.

### 2.2 Mobile layout (first pass — review pending)

`MobileTerminalLayout` is wired in `campaign-interface.tsx` via `useLayoutVariant()`. Below the breakpoint, users get a **guided flow** (burn select → burn confirm → redeem) instead of clipped three-panel overflow.

**Implemented (2026-07-17):**

| Piece | Path | Notes |
| ----- | ---- | ----- |
| Breakpoint hook | `src/hooks/use-layout-variant.ts` | `lg` 1024px; tablet landscape 768px → desktop |
| Layout switch | `campaign-interface.tsx` | `MobileTerminalLayout` vs `LcdTerminalLayout` |
| Shell | `layouts/mobile-terminal/index.tsx` | Step state, CTA (when powered), over-burn warning, `TxConfirmDialog` |
| Power pill | `mobile-power-pill.tsx` | Fixed chrome-right ON/OFF (red OFF); menu left |
| Step header | `guided-step-header.tsx` | Pill **Burn / Redeem** nav; redeem gated on credits |
| Chrome menu | `layout/mobile-chrome-menu.tsx` | Mobile-only top-right menu; desktop footer unchanged |
| Activity feed | `activity-feed.tsx` | Collapsible terminal log strip |
| Action chips | `action-chips.tsx` | Pill chips, centered scroll, equal `mt-2 mb-2`; **DEPLOY · INDEX · BATCH · STATUS · GUIDE** |
| Burn steps | `mobile-burn-step.tsx` | Reuses `BurnSelectionGrid` + `BurnConfirmCarousel` |
| Redeem step | `mobile-redeem-step.tsx` | Reward preview + credits |
| Batch sheet | `batch-redeem-sheet.tsx` | Stepper instead of typed `BATCH` |
| Touch targets | `burn-token-cell.tsx`, `burn-selection-grid.tsx` | `touchFriendly` prop — 44px steppers |

**Phase E progress (2026-07-18 → 2026-07-20):**

| Item | Notes |
| ---- | ----- |
| Mobile campaign title | Centered in shell; `AppChrome` `chromeTitle` desktop-only |
| Mobile chrome menu sizing | Same HUD surface as brand chrome (`border` / `bg-black/50` / `py-1.5`) |
| Power-off shell | Activity panel stays (label/log hidden). Ghost pills + ghost pill CTA. Displays `/55` green |
| Loading copy | Burn route loading shows `Loading campaign…` (no slug in spinner message) |
| Shape hybrid | HUD / menu / ON-OFF = sharp; Burn·Redeem, action chips, CTAs = `rounded-full`; confirms stay sharp LCD glass |
| Power pill | Chrome-right **ON/OFF** (fixed `h-9 w-12`, OFF red); menu chrome-left; shared `LCD_CHROME_MOBILE_SIDE_*` |
| Footer / chrome | Desktop footer unchanged. On mobile: footer hidden; menu top-left + power top-right (matched size) |
| Activity feed | Fixed height (`h-[5.5rem]`) + internal scroll; More/Less expand removed; off state keeps empty feed body |
| Confirm dialogs | `mobile-confirm-dialog.tsx` for DEPLOY / INDEX / over-burn (Yes/No LCD glass) |
| Tap surface (plan B) | Chips use `surface: 'tap'` — no `>` echo; tap-oriented GUIDE copy |
| Hydration / wallet session | `useLayoutVariant` returns `null` until mount (`useLayoutEffect`); bootstrap shell — no desktop flash / no hydration mismatch; no `pagehide` Beacon clear |
| Desktop Beacon connect | Use default Beacon pairing alert via `requestPermissions` (no forced transport); users choose extension or mobile wallet naturally. Active-account recovery on permission errors. |

**Not yet done / deferred:**

| Item | Phase | Notes |
| ---- | ----- | ----- |
| Burn / Redeem step placement | Review | Top pills feel wrong; redesign (e.g. tabs on module panel) still open |
| Wallet connect on Vercel mobile | Review | Deep link / WC still fragile when Matrix relays fail under CORS for `*.vercel.app` |
| `advanced-terminal-sheet.tsx` | Optional | Full log + typed input for power users — **deferred** |
| `CablesCanvas` skip / simplify | E | Still uses desktop `Background` only on mobile |
| `dvh` / safe-area pass | E | Partial — CTA uses `safe-area-inset-bottom`; HUD clearance `pt-14` |
| Manual test matrix (§9) | Review | **Not run** on real devices yet |
| UX polish | Review | Spacing, step transitions, iPad portrait — **needs review** |

`vh`-based **width** on desktop burn artwork may still need `dvh` tokens on small viewports inside shared burn components.

### 2.3 Already reasonable on mobile (other routes)


| Route              | Notes                                                               |
| ------------------ | ------------------------------------------------------------------- |
| `/create` (wizard) | `max-w-4xl`, vertical scroll, responsive token grids (`sm:`, `md:`) |
| `/campaigns`       | List + scroll, `max-w-4xl`                                          |
| `/admin`           | Responsive grids                                                    |
| `AppChrome`        | HUD header; corner brackets off on burn/home/preview terminals      |
| Wallet (Beacon)    | Mobile wallet apps via deep link                                    |


### 2.4 Architecture already prepared


| Asset                                                           | Role                                                            |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `terminal-commands.ts`                                          | Command dispatch — UI-agnostic; reusable from buttons or sheets |
| `terminal-messages.ts`                                          | Copy — shared across desktop and mobile                         |
| `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` | Same                                                            |
| `use-burn-redeem-state.ts`                                      | All burn/redeem state and timelines                             |
| `layouts/index.ts`                                              | Exports `LcdTerminalLayout` + `MobileTerminalLayout`            |


The **brain** is shared; the **mobile body** is implemented (first pass). Desktop three-panel layout unchanged at `lg+`.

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
│  BURN ── REDEEM         │  step indicator (active = brighter; no ●)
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
| Typed commands                        | **Action chips** — `DEPLOY`, `INDEX`, `BATCH`, `STATUS`, `GUIDE` (swipe row; no CONNECT) |
| `BATCH` via terminal prompt           | Bottom sheet + stepper (no typed `batch N`)                                           |
| Boot sequence (`VERIFYING HARDWARE…`) | Keep — short scripted sequence works on any screen                                    |
| Physical ON/OFF knob                  | Chrome-right **ON/OFF** pill (tap toggles); menu left; no bottom Power CTA               |
| `ERROR:` / `ACTION:` lines            | Inline banner or toast — same copy from `terminal-errors.ts`                          |
| Y/N confirm prompts                   | Native-style dialog or sheet                                                          |

**Tap surface (plan B → chip hierarchy 2026-07-19):** mobile chips do **not** call `runTerminalCommand`. Order **DEPLOY · INDEX · BATCH · STATUS · GUIDE** (horizontal scroll). DEPLOY/INDEX use a Yes/No dialog then `router.push`. BATCH opens the sheet (jumps to Redeem if needed). No CONNECT chip — primary CTA + panel. Desktop typed shell unchanged.

**Advanced / power users:** icon `>_` or “Advanced” opens a **bottom sheet** with full log + optional text input — **still deferred**.

**What stays shared:** `terminal-commands.ts`, `terminal-messages.ts`, `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` — invocation + copy surface differ (tap vs type).

Casual users complete burn/redeem with **buttons only**. Batch on mobile uses sheet + stepper, not typed `BATCH`.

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




### 7.3 Files (as implemented)

```text
src/hooks/
└── use-layout-variant.ts           # desktop vs mobile breakpoint

src/components/campaign-interface/
├── campaign-interface.tsx          # chooses layout by breakpoint
└── layouts/
    ├── index.ts                    # exports both layouts
    ├── lcd-terminal/               # existing desktop (unchanged)
    └── mobile-terminal/
        ├── index.tsx               # MobileTerminalLayout
        ├── guided-step-header.tsx  # BURN ● REDEEM indicator
        ├── activity-feed.tsx       # log strip / collapsible
        ├── action-chips.tsx        # DEPLOY, INDEX, BATCH, STATUS, GUIDE (scroll)
        ├── mobile-burn-step.tsx    # grid + carousel steps
        ├── mobile-redeem-step.tsx  # reward preview
        └── batch-redeem-sheet.tsx  # batch stepper sheet

# Shared burn components (touch-friendly prop):
# lcd-terminal/burn/burn-selection-grid.tsx, burn-token-cell.tsx
```

**Planned but not created:** `advanced-terminal-sheet.tsx` (optional; defer unless review demands it).

---



## 8. Implementation phases

```text
Phase A — Desktop burn UI (prerequisite)  ✅ DONE
  burn-terminal-selection-ui.md
  grid + carousel + burn-panel refactor

Phase B — Mobile strategy (this document)
  decisions recorded; no code required

Phase B4 — Campaign revenue analytics (v1)  ✅ DONE
  campaign-revenue-analytics.md
  tzkt-endpoint + creator/admin revenue UI

Phase C — Mobile layout shell  ✅ DONE (first pass)
  MobileTerminalLayout, guided flow, activity feed + chips
  breakpoint wiring in campaign-interface.tsx

Phase D — Adapt burn/redeem to mobile shell  ✅ DONE (first pass)
  burn grid + carousel + redeem step in mobile shell
  tablet landscape → LcdTerminalLayout

Phase E — Polish + review  ← CURRENT
  ✅ title hierarchy, rectangular Burn/Redeem + action chips, equal chip gaps
  ✅ green translucent displays (/55), loading without slug, ON/OFF chrome
  remaining: dvh/safe-area, cables perf, wizard xs, §9 device matrix
```

**Next session:** run §9 manual tests (incl. power off/on layout parity), fix issues found, finish Phase E polish.

---



## 9. Manual test matrix (mobile)



### LAN access from a phone

PC and phone on the **same Wi‑Fi**. From the repo root:

```bash
npm run dev:lan
```

On the phone open `http://<PC-LAN-IPv4>:3000` (Windows: `ipconfig` → Wi‑Fi IPv4). Allow Node.js through the **private** firewall if Windows prompts. Guest Wi‑Fi / AP isolation blocks device-to-device traffic.

Layout/shell review works on LAN IP. Beacon wallet on phone usually needs HTTPS — use the tunnel below.

`useLayoutVariant` is `null` until `useLayoutEffect` (neutral bootstrap shell — no hydration error, no desktop→mobile flash). Wallet session is **not** cleared on `pagehide` (that broke Temple return-to-browser).

### HTTPS tunnel (wallet on phone)

1. Start the app: `npm run dev` or `npm run dev:lan` (port **3000**).
2. In a second terminal:

```bash
npm run dev:tunnel
```

3. Copy the `https://….trycloudflare.com` URL from the cloudflared output and open it on the phone.
4. Connect Temple from that HTTPS origin (not the LAN IP).

Quick tunnel is free (no Cloudflare account). The URL changes each run. Do not commit tunnel URLs or treat them as production.

**Temple checklist (Shadownet) — tunnel *or* Vercel HTTPS:**

1. Open the app via **HTTPS** (Vercel deploy or `npm run dev:tunnel`). After wallet code changes: **close the tab** and open a fresh one (Beacon’s `getDAppClientInstance` caches the first config in that JS realm).
2. In Temple → Settings → custom network Shadownet with the **same RPC as the app** (prefer `https://rpc.tzkt.io/shadownet` when `rpc.shadownet.teztnets.com` head is stale — see [deploy-shadownet.md](../guides/deploy-shadownet.md) §14).
3. Desktop: CONNECT → choose wallet in Beacon alert (Temple extension or mobile path). Mobile: CONNECT → Temple (featured / deep link). Keep the browser tab open.
4. If Temple shows “Operation is loading”, switch to the browser ~2s, then return to Temple.
5. If Beacon shows “No server responded”, that is the Matrix / WC relay path — Close → CONNECT again (second try often helps on mobile).

App Beacon config mirrors production dApps: `appUrl` / `iconUrl` from `window.location.origin`, explicit WalletConnect `projectId`, and `getDAppClientInstance(..., true)` when rebuilding. Handshake no longer clears Beacon on `pagehide` / remount mid-connect (`btr-wallet-connecting`).

**WalletConnect `Proposal expired` (desktop):** after a successful Temple *extension* connect, Beacon still leaves a WC pairing proposal open; ~minutes later `@walletconnect/utils` rejects and Next shows Unhandled Runtime Error (often 2 overlays — one named, one empty). Mitigations in `beacon-wc-noise.ts` + `tezos-context.tsx`: global rejection/error guard suppresses that noise; after non-WC success we `disconnect()` the orphan WC transport. The Next.js “outdated” badge is unrelated.

**Beacon Matrix DNS (2026-07-19):** default SDK nodes `beacon-server-{1..4}.papers.tech` no longer resolve (`ERR_NAME_NOT_RESOLVED` → `AxiosError: Network Error` → UI “No server responded”). Because Beacon **merges** matrix config per region, the app overrides **all** regions with known-good relays (`diamond` / `sky` / `hope*`) in `tezos-context.tsx` so dead defaults are never selected.

**Vercel CSP + WalletConnect:** production CSP must include `frame-src` for `verify.walletconnect.org` / WalletConnect domains; without it, WC verification iframe is blocked and pairing fails even when relay hosts are healthy.

**Vercel Matrix CORS context (2026-07-20):** browser logs on `burn-to-redeem-tezos.vercel.app` showed Matrix `/_synapse/client/beacon/info` calls blocked (`No 'Access-Control-Allow-Origin'`). After testing an extension-first workaround, `connectWallet` was moved back to the default Beacon `requestPermissions` pairing flow so wallet choice and signature prompts remain natural and consistent with Beacon docs. Permission-error path still recovers `getActiveAccount()` if approval already landed. **Open:** mobile Vercel connect still depends on WC/Matrix and remains flaky under the same relay CORS.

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



## Summary of file changes


| Phase | Files                                                                                        | Status                                      |
| ----- | -------------------------------------------------------------------------------------------- | ------------------------------------------- |
| A     | `burn/*`, `burn-panel.tsx` — [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  | **Done**                                    |
| C–D   | `layouts/mobile-terminal/*`, `campaign-interface.tsx`, `use-layout-variant.ts`             | **Done** (first pass — review pending)      |
| E     | `cables-canvas.tsx`, `app-chrome.tsx`, wizard steps, `tx-confirm-dialog.tsx`                 | **Pending**                                 |
| —     | `advanced-terminal-sheet.tsx`                                                                | **Deferred** (optional power-user sheet)    |


---

*See also: [burn-redeem structure](../reference/burn-redeem-structure.md), [burn-terminal-selection-ui](burn-terminal-selection-ui.md), [product features*](../product/README.md)