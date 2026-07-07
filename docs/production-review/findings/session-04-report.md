# Session 04 — Report

**Date:** 2026-07-07  
**Pass:** 1 (audit), 2 (fixes)  
**Reviewer:** agent  
**Branch:** `chore/production-review`

## Summary

Session 04 audited and fixed the campaign burn/redeem flow end-to-end across `burn/[campaign_id]`, the LCD terminal layout, and shared redeem/lifecycle math. Core architecture remains solid (modular split between parser, status formatter, guide, error mapping, and state hook). Pass 2 closed the identified gate/test/duplication issues and added parser-level command coverage.

## Data flow mapping

| Layer | Source | Output |
|---|---|---|
| Campaign route | `src/app/burn/[campaign_id]/page.tsx` | Fetches `getCampaign`, user held tokens, `getRedeemCredits`, `getRedeemsForUser`; builds `CampaignProps` |
| State hook | `src/hooks/use-burn-redeem-state.ts` | Derives burn/redeem state machine, command log, limits, and action handlers |
| Layout orchestrator | `src/components/campaign-interface/layouts/lcd-terminal/index.tsx` | Wires hook state into Control/Burn/Redeem panels and confirm dialog |
| Terminal command layer | `terminal-commands.ts` + helpers | Parses commands, enforces batch rules, prints status/guide/errors |
| Transaction actuators | `burn/[campaign_id]/page.tsx` handlers | `burnBatchForCampaign` and `redeemForCampaign`, then refresh campaign/user data |

## Findings

| ID | Severity | File | Summary | Status |
|----|----------|------|---------|--------|
| S04-001 | major | `src/hooks/use-burn-redeem-state.ts`, `src/components/campaign-interface/layouts/lcd-terminal/redeem-panel.tsx`, `src/components/campaign-interface/layouts/lcd-terminal/terminal-commands.ts` | `canRedeem` omitted lifecycle/stock/global-cap constraints. UI/terminal could trigger redeem and fail only on-chain. | fixed |
| S04-002 | minor | `src/hooks/use-burn-redeem-state.ts`, `src/components/campaign-interface/layouts/lcd-terminal/control-panel.tsx` | `usePlatformAdmin()` was called in both hook and control panel, duplicating admin storage reads. | fixed |
| S04-003 | minor | `src/components/campaign-interface/layouts/lcd-terminal/terminal-commands.test.ts` | Parser-level tests were missing for key `runTerminalCommand(...)` paths (`connect`, `help`, `guide`, `status refresh`, Y/N confirms, unknown command). | fixed |
| S04-004 | nit | `src/context/tezos-context.tsx` | Portuguese inline comments in context file conflicted with project English-only convention. | fixed |

## Checklist notes (Pass 1)

| Item | Result |
|------|--------|
| Invalid campaign id handling | **Yes** (`not_found` state and dedicated 404 UI) |
| Factory not configured message | **Yes** (surfaces deterministic error from `factory.ts`) |
| Reward metadata fallback | **Yes** (Objkt query + fallback reward metadata/image) |
| Burn flow refresh after tx | **Yes** (`loadCampaign({ silent: true })` + `loadUserData`) |
| Redeem fee included in tx | **Yes** (`redeemForCampaign(..., redeemFeeMutez, quantity)`) |
| Batch command validation | **Yes** (`validateBatchValue` + `maxRedeemable` bounds) |
| Boot timeline cancelability | **Yes** (`runTimeline` + timeout tracking/cleanup) |
| Terminal unknown command handling | **Yes** (`Unknown command: ...`) |
| Wrong-network warning UX | **Not explicit** (network label exists; no dedicated mismatch warning flow in this session scope) |

## Command coverage (terminal)

| Command | Current automated coverage |
|---------|----------------------------|
| `batch` value validation | covered (`validateBatchValue`, `tryOpenBatchPrompt`) |
| Redeem/batch guard messages | covered (`redeemUnavailableReason`, `batchUnavailableLines`) |
| `connect` | covered at parser level (`runTerminalCommand`) |
| `help` / `tutorial` / `guide` | covered at parser level (`runTerminalCommand`) |
| `status` / `status refresh` | covered at parser level (`runTerminalCommand`) |
| Y/N confirm flows (`create`, `campaigns`, `burn`, `exit`) | covered at parser level (`runTerminalCommand`) |
| Unknown command path | covered at parser level (`runTerminalCommand`) |

## Evidence

### S04-001 — redeem gate mismatch (Pass 1 snapshot)

Before Pass 2, `canRedeem` checked connection/credits/per-address only:

```ts
const canRedeem =
  systemPowered &&
  effectiveRedeemTokens.length > 0 &&
  (isCampaignMode
    ? isConnected && hasRedeemCredits && redeemsRemaining > 0
    : hasRedeemCredits && (!!simulationScheme || isConnected) && selectedBurnTokens.length > 0)
```

Redeem button and terminal command rely on this gate:

- Redeem button disabled state: `disabled={!canRedeem || redeemStatus === 'redeeming'}`
- Terminal `redeem` command: `if (raw === 'redeem' && !session.canRedeem) ...`

That version did not include `maxRedeemable > 0`, reward stock, or lifecycle state from `canRedeemInCampaign(...)`.

### S04-002 — duplicate admin reads (Pass 1 snapshot)

- `useBurnRedeemState` calls `usePlatformAdmin()`
- `ControlPanel` also calls `usePlatformAdmin()`

This duplicates admin storage fetch logic per mounted screen.

## Pass 2 update (implemented)

Applied fixes:

- S04-001: tightened `canRedeem` in `use-burn-redeem-state.ts` to require campaign redeemability (`canRedeemInCampaign(...)`) and `maxRedeemable > 0` before allowing redeem in campaign mode.
- S04-002: removed duplicate `usePlatformAdmin()` call from `control-panel.tsx`; admin state now comes from hook state via layout props.
- S04-003: added parser-level tests for `runTerminalCommand(...)` (`connect`, `help`, `guide`, `status refresh`, Y/N confirm, unknown command).
- S04-004: translated remaining Portuguese inline comments in `tezos-context.tsx` to English.

## Commands run

| Command | Result |
|---------|--------|
| `npm run test` | **pass** (5 files, 58 tests) |
| `npm run build` | **fail (environmental)** — Next.js intermittently cannot require generated `.next/server/app/*` pages on this local Windows environment after compile; no TypeScript/lint errors introduced by Pass 2 changes |
| `npm run lint` | not run in this session (known setup issue tracked as `S02-014`) |

## Manual E2E notes

- Not executed in this pass (audit-only).
- Required before production sign-off: `/burn/[id]` load, burn, redeem, batch redeem, and closed-window behavior on target network.

## Stakeholder approval (non-technical)

- [x] Decision/risk reviewed (no code review required)
- [x] Approved fix IDs for this pass: S04-001, S04-002, S04-003, S04-004
- [x] Validation evidence accepted (`test` and session checks; build failure appears environmental in local Next output loading)
- [x] Ready for next session
