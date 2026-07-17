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
│           └── lcd-terminal/
│               ├── index.tsx               # Orchestrator: composes the 3 panels
│               ├── control-panel.tsx       # Left: terminal shell (input, log, ON/OFF)
│               ├── burn-panel.tsx          # Center: select/confirm + BURN
│               ├── burn/                   # Selection grid + confirm carousel
│               │   ├── burn-selection-grid.tsx
│               │   ├── burn-confirm-carousel.tsx
│               │   ├── burn-token-cell.tsx
│               │   └── burn-grid-layout.ts
│               ├── redeem-panel.tsx        # Right: reward + REDEEM + BATCH trigger
│               ├── landing-attract.ts      # Home attract content
│               ├── landing-attract-display.tsx
│               ├── terminal-commands.ts    # Command parser + dispatch (React-free)
│               ├── terminal-messages.ts    # HELP / TUTORIAL / prompts / error copy
│               ├── terminal-status.ts      # buildStatusLines() formatter
│               ├── terminal-guide.ts       # getNextStepHint() contextual guide
│               ├── terminal-errors.ts      # mapTxError() → ERROR/ACTION lines
│               ├── lcd-display-panel.tsx   # Reusable LCD shell
│               ├── cables-canvas.tsx       # Animated cable layer
│               ├── background.tsx          # Background + overlays
│               └── typewriter-text.tsx     # Letter-by-letter text effect
├── hooks/
│   └── use-burn-redeem-state.ts            # State + boot/burn/redeem timelines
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
| `terminal-commands.ts` | `runTerminalCommand(raw, session, mode, actions)` — parses input and dispatches effects through injected actions. Also `validateBatchValue`, `redeemUnavailableReason`, `openBatchPrompt`. |
| `terminal-messages.ts` | All user-facing copy (HELP, TUTORIAL, Y/N prompts, batch/error blocks) in one place. |
| `terminal-status.ts` | `buildStatusLines(...)` — formats campaign + wallet + session snapshot. `STATUS REFRESH` reloads on-chain first. |
| `terminal-guide.ts` | `getNextStepHint(state)` — the `GUIDE` / `NEXT` command. |
| `terminal-errors.ts` | `mapTxError(err, context)` — normalises Taquito/Beacon/contract errors into `ERROR:` + `ACTION:` lines. |

## Burn module (desktop Phase A)

Under `lcd-terminal/burn/`: Instagram-style **selection grid** and swipe **confirm carousel** — **implemented** (desktop Phase A). Spec: [burn-terminal-selection-ui.md](../updates/burn-terminal-selection-ui.md).

## Hook: useBurnRedeemState

`use-burn-redeem-state.ts` consolidates:
- System state: `systemPowered`, `displayLog`, boot states, glitch flags.
- Token state: `selectedBurnTokens`, `burnSelectionPhase`, `burnedDisplayPhase`.
- Actions: `toggleSystemPower`, `startProcess`, `doRedeem`, `addToDisplay`,
  `performShutdown`, `requestBatchPrompt`.
- Boot and burn **timelines** via `runTimeline(steps, …)`.
- Redeem limits delegated to `lib/redeem-math.ts`.

## Data Flow

```
CampaignInterface (campaign?)
  → useBurnRedeemState(campaign)
  → LcdTerminalLayout
      → Background
      → CablesCanvas
      → ControlPanel  (displayLog, addToDisplay, canRedeem, …) → runTerminalCommand
      → BurnPanel     (selection grid / carousel, startProcess, …)
      → RedeemPanel   (effectiveRedeemTokens, doRedeem, requestBatchPrompt, …)
```

Without `campaign` (home): landing attract. With `campaign` (`/burn/[campaign_id]`): full on-chain burn/redeem.

Mobile guided layout is planned: [mobile-strategy.md](../updates/mobile-strategy.md).

---

*See also: [Code structure](code-structure.md), [Home page structure](home-page.md)*
