# Burn-Redeem Interface Structure

This document describes the modular structure of the burn-redeem feature, refactored from the original 1742-line monolithic component.

## Directory Layout

```
src/
├── components/
│   ├── burn-redeem/                    # Feature folder
│   │   ├── index.ts                    # Re-exports
│   │   ├── burn-redeem-interface.tsx   # Slim orchestrator (~150 lines)
│   │   ├── control-panel.tsx           # Left: terminal log + ON/OFF button
│   │   ├── burn-panel.tsx              # Center: token select + burn button
│   │   ├── redeem-panel.tsx           # Right: reward display + redeem button
│   │   ├── lcd-display-panel.tsx       # Reusable LCD shell
│   │   ├── cables-svg.tsx              # SVG cable layer
│   │   ├── burn-redeem-background.tsx  # Background + overlays
│   │   └── typewriter-text.tsx         # Letter-by-letter text effect
│   ├── burn-redeem-interface.tsx       # Re-export from burn-redeem/ (backward compat)
│   └── burn-redeem-interface-old.tsx   # Original preserved backup
├── hooks/
│   └── use-burn-redeem-state.ts        # State + boot/burn/redeem logic
└── lib/
    └── glitch-utils.ts                 # applyTextGlitch, leetMap, errorMessages
```

## Component Responsibilities

| File | Role |
|------|------|
| `burn-redeem-interface.tsx` | Orchestrator: uses hook, composes background, cables, and three panels |
| `control-panel.tsx` | Left panel: LCD terminal log, campaign links, ON/OFF power button |
| `burn-panel.tsx` | Center panel: token dropdown, NFT preview, Burn button |
| `redeem-panel.tsx` | Right panel: reward token display, Redeem button |
| `lcd-display-panel.tsx` | Reusable LCD shell (green LCD layers, scanlines, glitch overlays) |
| `cables-svg.tsx` | Animated SVG cables (energy flow when powered, glow during burn) |
| `burn-redeem-background.tsx` | Background image, overlays, dark overlays when off |
| `typewriter-text.tsx` | Letter-by-letter typing effect with optional glitch |

## Hook: useBurnRedeemState

`use-burn-redeem-state.ts` consolidates:
- System state: `systemPowered`, `displayLog`, boot states, glitch flags
- Token state: `selectedBurnToken`, `burnedDisplayPhase`
- Actions: `toggleSystemPower`, `startProcess`, `doRedeem`, `addToDisplay`, `performShutdown`
- Boot and burn sequences (scheduleBoot/scheduleBurn logic)
- useEffects for connection feedback and glitch intervals

## Utilities: glitch-utils

- `applyTextGlitch(text, { severe, textGlitch })` — leet speak and error message insertion for terminal aesthetic
- `leetMap`, `ERROR_MESSAGES` — constants used by applyTextGlitch

## Data Flow

```
BurnRedeemInterface (campaign?)
  → useBurnRedeemState(campaign)
  → BurnRedeemBackground
  → CablesSvg
  → ControlPanel (displayLog, toggleSystemPower, ...)
  → BurnPanel (selectedBurnToken, startProcess, ...)
  → RedeemPanel (effectiveRedeemTokens, doRedeem, ...)
```

## Backward Compatibility

`src/components/burn-redeem-interface.tsx` re-exports from `./burn-redeem`, so imports in `app/page.tsx` and `app/burn/[campaign_id]/page.tsx` remain unchanged.

---

*See also: [Code structure](code-structure.md), [Home page structure](home-page.md)*
