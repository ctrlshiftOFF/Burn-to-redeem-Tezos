# Mobile strategy — burn/redeem and app-wide responsive plan

**Status:** In progress — mobile shell layout **done** (2026-11-25); device review and the mobile contract error (§2.5) still open  
**Scope:** app (responsive layouts for `/`, `/burn/[campaign_id]`, related UX)  
**Depends on:** [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md) — mobile selection grid landed; device QA still open; [campaign-revenue-analytics.md](campaign-revenue-analytics.md) — app shipped, verify blocked (B4)  
**Related:** Horizon A5; [v1-production-scope.md](v1-production-scope.md)  
**ADR:** D-04  
**Last updated:** 2026-12-01 (Taquito 25.2 Beacon defaults; contract error still unproven)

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

### 2.2 Mobile layout (shell done 2026-11-25 — device review pending)

`MobileTerminalLayout` is wired in `campaign-interface.tsx` via `useLayoutVariant()`. Home (`/`) and a campaign (`/burn/[id]`) use this same shell. Below the breakpoint, users get a **guided flow** (burn select → burn confirm → redeem) instead of clipped three-panel overflow. The page itself does not scroll (`100dvh`, body overflow locked).

**Implemented (2026-07-17):**

| Piece | Path | Notes |
| ----- | ---- | ----- |
| Breakpoint hook | `src/hooks/use-layout-variant.ts` | `lg` 1024px; tablet landscape 768px → desktop |
| Layout switch | `campaign-interface.tsx` | `MobileTerminalLayout` vs `LcdTerminalLayout` |
| Shell | `layouts/mobile-terminal/index.tsx` | Step state, CTA (power-on + actions), over-burn warning, `TxConfirmDialog` |
| Power | CTA + chrome menu | **Connect wallet** boots system; **Power off** in hamburger menu; no chrome ON/OFF pill |
| Step header | `guided-step-header.tsx` | Browser-style **Burn / Redeem** tabs above module bezel; redeem gated on credits |
| Chrome menu | `layout/mobile-chrome-menu.tsx` | Mobile-only top-left menu (links + Power off when lit); desktop footer unchanged |
| Activity feed | `activity-feed.tsx` | Fixed `h-32` (128px) window. Log is left-aligned and scrolls inside the window only when the text is taller. `kind: 'section'` lines render as `— CMD —` dividers |
| Action chips | `action-chips.tsx` | Text labels on a darker green band attached to the bottom of the activity panel; **DEPLOY · INDEX · BATCH · STATUS · GUIDE** |
| Burn steps | `mobile-burn-step.tsx` | Reuses `BurnSelectionGrid` + `BurnConfirmCarousel` |
| Redeem step | `mobile-redeem-step.tsx` | Reward preview + credits |
| Batch sheet | `batch-redeem-sheet.tsx` | Stepper instead of typed `BATCH`; `+`/`−` edit a draft, Apply commits |
| Touch targets | `burn-token-cell.tsx`, `burn-selection-grid.tsx` | `touchFriendly` prop — 44px steppers |

**Phase E progress (2026-07-18 → 2026-07-20):**

| Item | Notes |
| ---- | ----- |
| Mobile campaign title | Always-on title slot under HUD: campaign name, or `BURN TO REDEEM` on landing; dim when power off. `AppChrome` `chromeTitle` desktop-only |
| Mobile chrome menu sizing | Same HUD surface as brand chrome (`border` / `bg-black/50` / `py-1.5`) |
| Power-off shell | Activity window stays `h-32` (label hidden). Text labels dimmed. CTA stays lit as **Connect wallet** (starts boot), fixed to the bottom. Module window keeps the same size as when on (`#0a290a` at 55%) and does not scroll. The shell is `100dvh`, so the page itself does not scroll |
| Loading copy | Burn route loading shows `Loading campaign…` (no slug in spinner message) |
| Shape | HUD, menu, tabs, action labels, and CTAs are square. Spinners stay circular. Confirms stay sharp LCD glass (2026-11-25) |
| Power control | No chrome ON/OFF. Bottom CTA boots + connects; menu **Power off** when powered (`mobile-terminal-power-bridge`) |
| Footer / chrome | Desktop footer unchanged. On mobile: footer hidden; menu top-left only |
| Activity feed | Fixed `h-32` window on and off. Log is left-aligned and scrolls only when it is taller than the window (2026-11-25) |
| Confirm dialogs | `mobile-confirm-dialog.tsx` for DEPLOY / INDEX / over-burn (Yes/No LCD glass) |
| Tap surface (plan B) | Chips use `surface: 'tap'` — no `>` echo; tap-oriented GUIDE copy |
| Hydration / wallet session | `useLayoutVariant` returns `null` until mount (`useLayoutEffect`); bootstrap shell — no desktop flash / no hydration mismatch; no `pagehide` Beacon clear |
| Beacon connect (desktop + mobile) | BeaconWallet uses `name` + `network` + `requestPermissions`. Taquito 25.2 supplies the octez.io relay map (`EUROPE_WEST` only); the app no longer passes `matrixNodes` and still drops a saved non-octez node. No WC / deep-link / noise-guard. **Verified on Vercel** before this upgrade (desktop Temple extension + phone Temple via Beacon Matrix). Re-pair on Shadownet after 25.2 is still open. Mobile burn/redeem can still fail with `contract.non_existing_contract` — see §2.5. |
| Redeem reward artwork | Mobile Redeem showed token name + empty panel after burn. Cause: single `<img>` + `opacity-0` until load, Objkt/IPFS hang, `placekitten` fallback, no `imageCandidates`. Fixed 2026-08-17 with a candidate walk in a fixed square. **2026-11-25:** mobile (and the mobile confirm carousel) tries `https://gateway.pinata.cloud/ipfs/<cid>` before the Objkt CDN. Preview frame is 160px (`object-contain`). A live GIF on a phone is still untested. |
| Burn selection grid spacing/scroll | Desktop keeps the original grid (3 columns, 2 only for exactly 2 tokens, hero for 1). Mobile selection fills the module width, puts the status bar flush at the top, and always uses 3 columns with gap and a visible border. Quantity controls stay an image overlay. Confirm carousel is unchanged. |
| Burn / Redeem step placement | Browser-style tabs sit above the module bezel (active tab merges into panel) (2026-09-29). |
| Power CTA unify | Removed chrome ON/OFF pill. **Connect wallet** starts boot; **Power off** in menu. The primary action is fixed to the bottom on home and campaign, 8px above the screen edge (2026-11-25). Mobile artwork tries `https://gateway.pinata.cloud/ipfs/<cid>` before the Objkt CDN. |
| Title slot + chips | Landing fills title with `BURN TO REDEEM`, flush under the menu. DEPLOY / INDEX / BATCH / STATUS / GUIDE are text labels on a darker `#041407` band that shares the activity panel border. No capsules, no chip scroll row (2026-11-25). |
| Page fades | Removed. No top or bottom `linear-gradient` on the mobile shell (2026-11-25). |
| Burn / Redeem gesture | The step body remounts with `key={guidedStep}` so a drag started on one step does not stick on the next (2026-11-25). |
| Burn selection vs confirm | Selection fills the module: status bar flush at the top, then a 3-column grid with gap and borders. Confirm carousel was not restyled (2026-11-25). |
| Bottom module height | `flex-1` under the tabs. On a 390×844 phone it measured about 478px because it fills leftover height. That number is not a CSS constant. |

**Not yet done / deferred:**

| Item | Phase | Notes |
| ---- | ----- | ----- |
| `advanced-terminal-sheet.tsx` | Optional | Full log + typed input for power users — **deferred** |
| `CablesCanvas` skip / simplify | E | Still uses desktop `Background` only on mobile |
| Manual test matrix (§9) | Review | Wallet connect on phone **done**; rest of matrix not fully run. The shell in this section is in code and is not a device sign-off |
| Mobile `non_existing_contract` | Review | Burn/redeem wallet error on phone only. Probes logged; root cause **not proven**. No code change. See §2.5. |
| UX polish | Review | Spacing, step transitions, iPad portrait — **needs review** |

`vh`-based **width** on desktop burn artwork may still need `dvh` tokens on small viewports inside shared burn components.

### 2.5 Mobile burn/redeem: contract does not exist (2026-11-25)

Investigation only. No code change.

`TezosOperationError: (temporary) proto.025-PsUshuai.contract.non_existing_contract` showed up on mobile burn and redeem. Desktop burn and redeem with the same wallet succeeded. The user confirmed desktop is on the same network (Shadownet), the same RPC, and the same contract addresses.

Probes on the phone (narrow viewport, 384px) recorded:

| Field | Captured value |
| ----- | -------------- |
| RPC | `https://rpc.tzkt.io/shadownet` |
| Beacon network | `custom`, name `shadownet`, same RPC |
| Factory | `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` |
| Burn and reward token | `KT1TNFqWikLzVDnNMPmk2WrghQz3mVMmk2HK` |
| Chain id | Not captured |

The burn failure probe stored the error only as `[object Object]`. It did not keep the protocol id or the operation payload. No desktop probe run was logged. The user confirmed desktop uses this same Shadownet network, the same RPC, and the same contract addresses.

The root cause is not proven. A difference in the transaction payload (parameter, entrypoint, or amount) between mobile and desktop is still possible. No wallet or contract code was changed for this error.

The local `.git/hooks/post-commit` file that called the Hermes script was removed on this machine. That hook is not in the repository.

### 2.3 Already reasonable on mobile (other routes)


| Route              | Notes                                                               |
| ------------------ | ------------------------------------------------------------------- |
| `/create` (wizard) | `max-w-6xl`, vertical scroll; 3 columns from `xl`, stacked below |
| `/campaigns`       | List + scroll, `max-w-4xl`                                          |
| `/admin`           | Responsive grids                                                    |
| `AppChrome`        | HUD header; corner brackets off on burn/home/preview terminals      |
| Wallet (Beacon)    | Taquito 25.2 default `octez.io` relays; desktop + mobile connect **verified on Vercel** before the upgrade, without WalletConnect |


### 2.4 Architecture already prepared


| Asset                                                           | Role                                                            |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `terminal-commands.ts`                                          | Command dispatch — UI-agnostic; reusable from buttons or sheets |
| `terminal-messages.ts`                                          | Copy — shared across desktop and mobile                         |
| `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` | Same                                                            |
| `use-burn-redeem-state.ts`                                      | All burn/redeem state and timelines                             |
| `layouts/index.ts`                                              | Exports `LcdTerminalLayout` + `MobileTerminalLayout`            |


The **brain** is shared. The **mobile body** layout landed 2026-11-25 (device review and §2.5 still open). Desktop three-panel layout unchanged at `lg+`.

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
│ [≡]  BRN  [logo]  RDM   │  AppChrome HUD (menu left; no ON/OFF)
├─────────────────────────┤
│  ACTIVITY               │
│ DEPLOY · INDEX · …      │  one panel; darker band on the base
├─────────────────────────┤
│ BURN │ REDEEM           │  browser tabs above module bezel
│   active step content   │
│   (grid / carousel /    │
│    reward preview)      │
├─────────────────────────┤
│   [ Connect wallet ]    │  power-on + actions CTA
└─────────────────────────┘
```

**Steps map to existing state:**


| Step           | UI                                                                           | Hook / state                       |
| -------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| Burn — select  | Full-width module. Status bar flush at the top, then a 3-column grid ([burn-terminal-selection-ui](burn-terminal-selection-ui.md)) | `burnSelectionPhase === 'select'`  |
| Burn — confirm | Confirm carousel                                                             | `burnSelectionPhase === 'confirm'` |
| Redeem         | Reward preview + credits                                                     | `canRedeem`, `doRedeem`            |


Auto-advance hints (optional): after successful burn, focus redeem step; if user has credits on load, allow jumping to redeem via chip or step indicator tap.

**Optional shortcuts (not primary tabs):** overflow menu or tappable step labels to jump to Redeem when `hasRedeemCredits`, or back to Burn — avoids fighting the guided narrative.

---



## 5. Terminal on mobile — cultural equivalent

On PC, the control panel is **DOS / BBS / shell**: typed commands (`STATUS`, `BATCH`, `HELP`), boot theatre, `>` prompt. That fits keyboard + wide screen.

On mobile, a full operator terminal is poor UX (keyboard covers half the screen; typing is friction). The **equivalent** keeps terminal **voice** without terminal **chrome**:


| Desktop (today)                       | Mobile (shipped 2026-11-25)                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| Scrolling log in control panel        | **Activity feed** — fixed `h-32`, left-aligned, green on `#0a290a` at 55%. Scrolls inside the window only |
| Typed commands                        | **Action labels** — `DEPLOY`, `INDEX`, `BATCH`, `STATUS`, `GUIDE` on a `#041407` band attached to the activity panel. No swipe row, no capsules |
| `BATCH` via terminal prompt           | Bottom sheet + stepper (no typed `batch N`)                                           |
| Boot sequence (`VERIFYING HARDWARE…`) | Keep — short scripted sequence works on any screen                                    |
| Physical ON/OFF knob                  | Bottom **Connect wallet** CTA starts boot (+ wallet); **Power off** in hamburger menu |
| `ERROR:` / `ACTION:` lines            | Inline banner or toast — same copy from `terminal-errors.ts`                          |
| Y/N confirm prompts                   | Native-style dialog or sheet                                                          |

**Tap surface (plan B → chip hierarchy 2026-07-19, band 2026-11-25):** mobile labels do **not** call `runTerminalCommand`. Order **DEPLOY · INDEX · BATCH · STATUS · GUIDE**, in one band with the activity log. The page does not scroll to reveal them. DEPLOY/INDEX use a Yes/No dialog then `router.push`. BATCH opens the sheet (jumps to Redeem if needed). No CONNECT chip — primary CTA + panel. Desktop typed shell unchanged.

**Advanced / power users:** icon `>_` or “Advanced” opens a **bottom sheet** with full log + optional text input — **still deferred**.

**What stays shared:** `terminal-commands.ts`, `terminal-messages.ts`, `terminal-status.ts`, `terminal-guide.ts`, `terminal-errors.ts` — invocation + copy surface differ (tap vs type).

Casual users complete burn/redeem with **buttons only**. Batch on mobile uses sheet + stepper, not typed `BATCH`.

---



## 6. Aesthetic — desktop machine vs mobile app


| Keep (both)                         | Desktop only                                     | Mobile evolution                                   |
| ----------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| LCD green palette, dark backgrounds | Zinc chassis, corner “screws”, 3 physical panels | Fixed panels, square corners, no page fades        |
| Monospace labels, UPPERCASE CTAs    | Round BURN/REDEEM/ON-OFF knobs                   | Square tabs and a square bottom CTA. No capsules   |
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
| Wizard                         | Mobile: `grid-cols-2` token grid below `sm`, three per row from `sm` up; compact Step N of 6, app-bar title; keyboard vs sticky footer still to watch |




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
        ├── guided-step-header.tsx  # Burn/Redeem browser tabs (above module bezel)
        ├── activity-feed.tsx       # log strip / collapsible
        ├── action-chips.tsx        # DEPLOY, INDEX, BATCH, STATUS, GUIDE (scroll)
        ├── mobile-burn-step.tsx    # grid + carousel steps
        ├── mobile-redeem-step.tsx  # reward preview
        ├── batch-redeem-sheet.tsx  # batch stepper sheet
        └── mobile-confirm-dialog.tsx

# Power bridge: src/lib/mobile-terminal-power-bridge.ts (menu Power off)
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

Phase C — Mobile layout shell  ✅ DONE
  MobileTerminalLayout, guided flow, activity feed + option band
  breakpoint wiring in campaign-interface.tsx

Phase D — Adapt burn/redeem to mobile shell  ✅ DONE
  burn grid + carousel + redeem step in mobile shell
  tablet landscape → LcdTerminalLayout

Phase E — Polish + review  ← CURRENT
  ✅ title hierarchy, square Burn/Redeem tabs, action labels on the activity band
  ✅ green translucent displays (/55), loading without slug
  ✅ mobile redeem artwork (`MediaImage` candidates + local SVG, 2026-08-17)
  ✅ burn grid spacing/scroll tuning (desktop + mobile, 2026-08-17)
  ✅ Burn/Redeem browser tabs above module bezel (2026-09-29)
  ✅ Power via Connect wallet CTA; Power off in menu; chrome ON/OFF removed (2026-09-29)
  ✅ Landing title slot (`BURN TO REDEEM`), flush under the menu (2026-11-25)
  ✅ Fixed dashboard (2026-11-25): `100dvh`, body scroll locked, CTA 8px above the edge, no page fades
  ✅ Activity `h-32`, left-aligned; option band `#041407` on the same panel
  ✅ Pinata gateway first on mobile artwork; preview frame 160px
  ✅ Burn/Redeem remount (`key={guidedStep}`); selection is full-width with the status bar on top
  remaining: cables perf, wizard xs, §9 device matrix, mobile `non_existing_contract` (§2.5, unproven, no code change)
```

**Next session:** device review (§9) on a phone and an iPad, including a live GIF on the Pinata-first path. Wallet connect on Vercel is already verified. The contract error in §2.5 is unproven — do not treat a Beacon network-type change as the fix.

---



## 9. Manual test matrix (mobile)



### LAN access from a phone

PC and phone on the **same Wi‑Fi**. From the repo root:

```bash
npm run dev:lan
```

On the phone open `http://<PC-LAN-IPv4>:3000` (Windows: `ipconfig` → Wi‑Fi IPv4). Next 16 blocks dev resources for that host unless it is listed in `allowedDevOrigins` (`next.config.js` allows `192.168.*.*`). Restart `dev:lan` after changing that list. Allow Node.js through the **private** firewall if Windows prompts. Guest Wi‑Fi / AP isolation blocks device-to-device traffic.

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

**Temple checklist (Shadownet) — desktop:**

1. Open the app via **HTTPS** (Vercel) or local `npm run dev`. After wallet code changes: **close the tab** and open a fresh one.
2. Temple extension unlocked; Shadownet RPC aligned with the app (see [deploy-shadownet.md](../guides/deploy-shadownet.md) §14).
3. CONNECT → Beacon chooser → Temple → approve.

**Updated (2026-07-20) — lean Beacon + curated Matrix relays:** no `walletConnectOptions`, deep-link `appUrl`/`iconUrl`, `featuredWallets`, WC noise guard, or `btr-wallet-connecting` handshake. `BeaconWallet` used **name + network + curated `matrixNodes`** (Trilitech `beacon-node-*.octez.io` in `EUROPE_WEST`; non-EU regions empty) so the SDK did not fall through to dead `papers.tech` defaults. That change did not restyle the shell. The shell described in §2.2 is the **2026-11-25** layout.

**Updated (2026-12-01) — Taquito 25.2 / Beacon 4.9:** the app no longer passes `matrixNodes`. `@taquito/beacon-wallet@25.2.0` already defaults to that octez.io map and no longer depends on `papers.tech`. `tezos-context.tsx` still clears `beacon:matrix-selected-node` when the saved host is not `*.octez.io`, so a browser that paired on Beacon 4.5 does not keep a dead relay. `clearActiveAccount()` is unchanged (it does not call `disconnect()`). Shadownet re-pair after this upgrade is still open.

**Verify (2026-07-20, Vercel):** desktop Temple connect **and** phone Temple connect both work with this relay map. Mobile does not need app-side WalletConnect for Beacon → Temple; Matrix P2P over `octez.io` is enough. Do not reintroduce WC/deep-link unless a specific wallet path requires it.

### Guided flow

In code as of **2026-11-25** (not a device sign-off): the page does not scroll; the activity window is `h-32` and left-aligned; DEPLOY / INDEX / BATCH / STATUS / GUIDE sit on the activity panel; previews are 160px; mobile artwork tries the Pinata gateway first; Burn/Redeem remounts the module; burn selection is a full-width 3-column grid with the status bar on top; the confirm carousel was not restyled. Off-state panels use `#0a290a` at 55%.

- [x] Wallet connect on phone (Beacon → wallet app → return) — verified on Vercel with `octez.io` relays
- [ ] Power / boot sequence readable on a phone (page scroll is locked in code)
- [ ] Burn select grid: tap, stepper, CONTINUE
- [ ] Burn confirm carousel: swipe, BURN
- [ ] Activity feed shows burn progress and errors
- [ ] Redeem step: credits, fee, artwork, REDEEM — Pinata-first plus a 160px frame (2026-11-25); re-test a live GIF on a phone
- [ ] Batch redeem via sheet (not typed terminal)
- [ ] Jump to redeem when credits already exist (shortcut)



### Tablet

- [ ] iPad landscape: three panels visible and usable
- [ ] iPad portrait: guided flow (or documented fallback)



### Regression desktop

- [ ] Three-panel layout unchanged after `lg`
- [ ] Typed terminal still works on desktop
- [x] Burn grid + carousel on desktop (Phase A — [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md))
- [x] Wallet connect on Vercel (Temple extension) — verified with `octez.io` relays (2026-07-20)

---



## 10. Open questions (resolve during implementation)


| Item                          | Notes                                                      |
| ----------------------------- | ---------------------------------------------------------- |
| Exact breakpoint for 3 panels | Start `lg`; validate iPad 1024 landscape with `52vh` width |
| Tablet portrait               | Guided only vs experimental 2-column — device test         |
| Activity feed default         | **Resolved 2026-11-25** — always visible, fixed `h-32`, not collapsible |
| Advanced terminal sheet       | **Deferred** — not in v1                                   |
| Home `/` vs campaign          | **Resolved 2026-11-25** — both use `MobileTerminalLayout`  |


---



## Summary of file changes


| Phase | Files                                                                                        | Status                                      |
| ----- | -------------------------------------------------------------------------------------------- | ------------------------------------------- |
| A     | `burn/*`, `burn-panel.tsx` — [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  | **Done**                                    |
| C–D   | `layouts/mobile-terminal/*`, `campaign-interface.tsx`, `use-layout-variant.ts`             | **Done** (device review still open)         |
| E     | Mobile shell polish in `layouts/mobile-terminal/*` (2026-11-25). Cables perf and wizard xs still open | **Layout done**; §9 and §2.5 open |
| —     | `advanced-terminal-sheet.tsx`                                                                | **Deferred** (optional power-user sheet)    |


---

*See also: [burn-redeem structure](../reference/burn-redeem-structure.md), [burn-terminal-selection-ui](burn-terminal-selection-ui.md), [product features*](../product/README.md)