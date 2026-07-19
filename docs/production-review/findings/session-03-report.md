# Session 03 — Report

**Date:** 2026-07-07  
**Pass:** 1 (audit), 2 (fixes)  
**Reviewer:** agent  
**Branch:** `chore/production-review`

## Summary

Session 03 reviewed and fixed the `/create/wizard` flow against `create_and_deposit` contract invariants. Pass 2 removed the burn-token truncation mismatch, added deterministic pre-submit validation (divisibility and time window), normalized NAT-like numeric inputs, introduced explicit load error surfaces, protected token loading against stale async responses, added wizard validation unit tests, and removed legacy simulation mode plumbing.

## Findings

| ID | Severity | File | Summary | Status |
| --- | --- | --- | --- | --- |
| S03-001 | major | `src/app/create/wizard/page.tsx` | Burn token selection now enforces contract max (`20`) in UI and submit path; silent truncation removed. | fixed |
| S03-002 | major | `src/app/create/wizard/page.tsx`, `src/app/create/wizard/_lib/wizard-validation.ts` | Added pre-submit validation for `reward_deposit % reward_amount == 0` with explicit user-facing message before wallet flow. | fixed |
| S03-003 | major | `src/app/create/wizard/page.tsx`, `src/app/create/wizard/_lib/wizard-validation.ts` | Added pre-submit/start-step guard for invalid time windows (`start_time < end_time`). | fixed |
| S03-004 | minor | `src/app/create/wizard/page.tsx`, `src/app/create/wizard/_lib/wizard-validation.ts` | NAT-like fields now normalized/clamped consistently (`Math.floor`, bounded min values) before submit. | fixed |
| S03-005 | minor | `src/app/create/wizard/page.tsx`, `src/app/create/wizard/_components/step-*.tsx` | Collection/token load failures now surface explicit UI error messages instead of silent empty-state fallback. | fixed |
| S03-006 | minor | `src/app/create/wizard/page.tsx` | Added request-id stale-response guards for collections and token loading to prevent race-condition UI drift. | fixed |
| S03-007 | minor | `src/hooks/use-burn-redeem-state.ts`, `src/components/campaign-interface/layouts/lcd-terminal/*`, `src/lib/simulation-scheme.ts` | Removed legacy simulation mode branch and localStorage scheme path; burn/redeem now run only in campaign mode connected to live Objkt/on-chain data. | fixed |
| S03-008 | minor | `src/app/create/wizard/_lib/wizard-validation.test.ts` | Added wizard validation unit tests for numeric normalization, time-window checks, max burn token cap, and divisibility checks. | fixed |
| S03-009 | nit | `src/app/create/wizard/page.tsx` | Replaced `catch (err: any)` in submit flow with `unknown` + safe message extraction. | fixed |

## Pass 2 update (implemented)

Applied fixes:

- Added `wizard-validation` helper module with shared validation/normalization logic:
  - `MAX_BURN_TOKENS`
  - `normalizeNat(...)`
  - `getTimeWindowError(...)`
  - `getSubmitValidationError(...)`
- Enforced burn-token cap in selection and submit path; removed submit `slice(0, 20)` behavior.
- Added Step 4/Step 5 gating improvements:
  - reward deposit divisibility check (`rewardDeposit % redeemAmount === 0`)
  - time-window validity check before moving past limits step
- Normalized numeric setters for `redeemAmount`, `creditsPerRedeem`, `rewardDeposit`, `perAddressMax`, and burn amount per token.
- Added explicit async error states for collections, burn tokens, and reward tokens, surfaced in wizard step UIs.
- Added request-staleness guards with per-target request ids for collections/burn/reward token loading.
- Updated submit error handling to use `unknown` and stable message formatting.
- Added wizard validation tests in `wizard-validation.test.ts`.
- Removed legacy simulation mode:
  - deleted `src/lib/simulation-scheme.ts`
  - removed simulation branches from burn/redeem state and terminal panels
  - updated terminal guidance/session wiring to campaign-only flow

## Commands run

| Command | Result |
| --- | --- |
| `npm run test` | **pass** (6 files, 62 tests) |
| `npm run build` | **pass** |

## Manual test notes (Shadownet)

- Not executed in this pass.
- Still required before production sign-off: wallet-connected create flow on target network, including invalid-parameter UX and final `/burn/[campaign_id]` navigation.

## Stakeholder approval (non-technical)

- [x] Decision/risk reviewed (no code review required)
- [x] Approved fix IDs for Pass 2: S03-001, S03-002, S03-003, S03-004, S03-005, S03-006, S03-007, S03-008, S03-009
- [x] Validation evidence accepted (`npm run test`, `npm run build`)
- [x] Ready for next session