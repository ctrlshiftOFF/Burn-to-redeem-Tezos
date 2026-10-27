# Burn-Redeem Interface Structure

This document describes the modular structure of the burn-redeem feature. The
UI is a real burn-to-redeem tool on Tezos wearing an MS-DOS "installation" skin.

Canonical shell name: **`CampaignInterface`** ([ADR-005](../architecture/decisions.md#adr-005)).

## Fiction vs reality

Two layers with clear boundaries:

- **Transaction layer (actuators):** `burn-panel` and `redeem-panel`. The
  physical buttons trigger `startProcess` / `doRedeem` → wallet signature →
  `campaign.onBurn` / `campaign.onRedeem`. The standard flow is completable with
  buttons alone — except batch redeem.
- **Terminal / HUD layer:** `control-panel` + the `terminal-*` modules. Real
  information and diagnostics with a DOS aesthetic. The **only** scripted
  theatre is the boot sequence (e.g. `VERIFYING HARDWARE`). Every command is
  real, and on-chain failures always surface a specific, actionable error.

`batch` is the deliberate exception to "buttons alone": the BATCH button on the
redeem panel opens a prompt, and the quantity is typed in the terminal.

## Directory Layout

```
src/
├── components/
│   └── campaign-interface/
│       ├── campaign-interface.tsx          # Shell: picks layout, owns state hook
│       ├── index.ts
│       └── layouts/
│           ├── index.ts
│           ├── lcd-terminal/
│           │   ├── index.tsx               # Orchestrator: composes the 3 panels
│           │   ├── control-panel.tsx       # Left: terminal shell (input, log, ON/OFF)
│           │   ├── burn-panel.tsx          # Center: select/confirm + BURN
│           │   ├── burn/                   # Selection grid + confirm carousel
│           │   │   ├── burn-selection-grid.tsx
│           │   │   ├── burn-confirm-carousel.tsx
│           │   │   ├── burn-token-cell.tsx
│           │   │   └── burn-grid-layout.ts
│           │   ├── redeem-panel.tsx        # Right: reward + REDEEM + BATCH trigger
│           │   └── …                         # terminal-*, background, cables, etc.
│           └── mobile-terminal/            # Guided mobile shell (A5)
│               ├── index.tsx               # MobileTerminalLayout
│               ├── guided-step-header.tsx
│               ├── activity-feed.tsx
│               ├── action-chips.tsx
│               ├── mobile-burn-step.tsx
│               ├── mobile-redeem-step.tsx
│               └── batch-redeem-sheet.tsx
├── hooks/
│   ├── use-burn-redeem-state.ts            # State + boot/burn/redeem timelines
│   └── use-layout-variant.ts               # desktop vs mobile breakpoint
└── lib/
    ├── burn-redeem-types.ts                # CampaignProps
    ├── redeem-math.ts                       # Pure redeem-limit math (unit-tested)
    └── glitch-utils.ts                      # applyTextGlitch, leetMap, errorMessages
```

Simulation helpers (`simulation-scheme.ts`) were removed from the product path.

## Terminal modules

The control panel is a thin visual shell. All command logic lives in pure,
dependency-light modules that are unit-testable and reusable by a future
single-panel mobile layout:

| Module | Role |
|--------|------|
| `terminal-commands.ts` | `runTerminalCommand(raw, session, mode, actions)` — parses input and dispatches effects through injected actions. Also `validateBatchValue`, `redeemUnavailableReason`, `openBatchPrompt`. Typed commands print a `section` header (boxed on desktop) instead of a `> cmd` echo. |
| `terminal-messages.ts` | All user-facing copy (HELP, TUTORIAL, Y/N prompts, batch/error blocks) in one place. |
| `terminal-status.ts` | `buildStatusLines(...)` — formats campaign + wallet + session snapshot. Labels are uppercase; campaign name is uppercase; values (status, network, addresses) keep original case. `STATUS REFRESH` reloads on-chain first. |
| `terminal-guide.ts` | `getNextStepHint(state)` — the `GUIDE` / `NEXT` command. |
| `terminal-errors.ts` | `mapTxError(err, context)` — normalises Taquito/Beacon/contract errors into `ERROR:` + `ACTION:` lines. |

## Burn module (desktop Phase A)

Under `lcd-terminal/burn/`: Instagram-style **selection grid** and swipe **confirm carousel** — **implemented** (desktop Phase A). Spec: [burn-terminal-selection-ui.md](../updates/burn-terminal-selection-ui.md).

## Hook: useBurnRedeemState

`use-burn-redeem-state.ts` consolidates:
- System state: `systemPowered`, `displayLog` (`kind: 'line' | 'section'`), boot states, glitch flags.
- Token state: `selectedBurnTokens`, `burnSelectionPhase`, `burnedDisplayPhase`.
- Actions: `toggleSystemPower`, `startProcess`, `doRedeem`, `addToDisplay`,
  `performShutdown`, `requestBatchPrompt`.
- Boot and burn **timelines** via `runTimeline(steps, …)`.
- Redeem limits delegated to `lib/redeem-math.ts`.

`useTerminalAudio` (`src/hooks/use-terminal-audio.ts`) watches the same flags and turns rising edges into cues. Synthesis lives in `src/lib/terminal-audio/` and is not part of this hook. Spec: [terminal-audio.md](../updates/terminal-audio.md).

## Data Flow

```
CampaignInterface (campaign?)
  → useBurnRedeemState(campaign)
  → useTerminalAudio(state)
  → useLayoutVariant() → desktop | mobile
  → LcdTerminalLayout (lg+ / tablet landscape)
      → Background, CablesCanvas, ControlPanel, BurnPanel, RedeemPanel
  → MobileTerminalLayout (< lg, phone portrait)
      → Background, GuidedStepHeader, ActivityFeed, ActionChips
      → MobileBurnStep / MobileRedeemStep, primary CTA bar
```

Without `campaign` (home): landing attract. With `campaign` (`/burn/[campaign_id]`): full on-chain burn/redeem. Both routes use the same layout switch.

Mobile guided layout: [mobile-strategy.md](../updates/mobile-strategy.md) — **Phases C–D implemented**; Phase E + review pending.

---

*See also: [Code structure](code-structure.md), [Home page structure](home-page.md)*
