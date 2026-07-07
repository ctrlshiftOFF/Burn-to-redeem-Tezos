# Session 01 — Report

**Date:** 2026-07-07  
**Pass:** 1 (audit), 2 (fixes)  
**Reviewer:** agent  
**Branch:** `chore/production-review`

## Summary

Session 01 reviewed the Factory contract, SmartPy tests, deploy configuration, and `src/lib/factory.ts` wrappers against current UI callers. Core on-chain logic is solid and tests pass in WSL, with key controls from audit v2 still present (composite `locked_tokens`, exact fees, committed-balance withdraw logic, and batch redeem cap). Main findings are integration/documentation drift: one on-chain view expected by UI does not exist, burn-address constants diverged between contract and Objkt helpers, and contract docs still describe old entrypoints/signatures.

## Mapping table (contract ↔ factory.ts ↔ UI)


| Contract entrypoint / view                     | `src/lib/factory.ts` wrapper | UI caller(s)                                               |
| ---------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| `create_and_deposit(params)`                   | `createAndDeposit(...)`      | `src/app/create/wizard/page.tsx`                           |
| `burn_batch(params)`                           | `burnBatchForCampaign(...)`  | `src/app/burn/[campaign_id]/page.tsx`                      |
| `redeem({ campaign_id, quantity })`            | `redeemForCampaign(...)`     | `src/app/burn/[campaign_id]/page.tsx`                      |
| `withdraw({ campaign_id, mode })`              | `withdrawForCampaign(...)`   | `src/app/my-campaigns/page.tsx`                            |
| `claim_expired(campaign_id)`                   | **No wrapper**               | No UI caller                                               |
| `get_campaign(campaign_id)`                    | `getCampaign(...)`           | `src/app/burn/[campaign_id]/page.tsx`                      |
| `get_redeem_credits({ campaign_id, address })` | `getRedeemCredits(...)`      | `src/app/burn/[campaign_id]/page.tsx`                      |
| `get_next_campaign_id()`                       | `getNextCampaignId(...)`     | `src/app/admin/page.tsx`, `createAndDeposit(...)`          |
| `get_platform_fee()`                           | `getPlatformFee(...)`        | `src/app/create/wizard/page.tsx`, `src/app/admin/page.tsx` |
| `get_redeem_fee_split()`                       | `getRedeemFeeSplit(...)`     | `src/app/admin/page.tsx`                                   |
| `get_redeem_fee_default()`                     | `getRedeemFeeDefault(...)`   | `src/app/create/wizard/page.tsx`, `src/app/admin/page.tsx` |
| `get_default_fee_split()`                      | `getDefaultFeeSplit(...)`    | `src/app/admin/page.tsx`                                   |
| `set_platform_fee(mutez)`                      | `setPlatformFee(...)`        | `src/app/admin/page.tsx`                                   |
| `propose_admin(address)`                       | `proposeAdmin(...)`          | `src/app/admin/page.tsx`                                   |
| `accept_admin()`                               | `acceptAdmin(...)`           | `src/app/admin/page.tsx`                                   |
| `set_community_wallet(address)`                | `setCommunityWallet(...)`    | `src/app/admin/page.tsx`                                   |
| `set_redeem_fee_split(...)`                    | `setRedeemFeeSplit(...)`     | `src/app/admin/page.tsx`                                   |
| `set_redeem_fee_default(mutez)`                | `setRedeemFeeDefault(...)`   | `src/app/admin/page.tsx`                                   |
| `set_default_fee_split(nat)`                   | `setDefaultFeeSplit(...)`    | `src/app/admin/page.tsx`                                   |
| `recover_tez()`                                | `recoverTez(...)`            | `src/app/admin/page.tsx`                                   |
| `recover_tokens(params)`                       | `recoverTokens(...)`         | `src/app/admin/page.tsx`                                   |




## Findings


| ID      | Severity | File                                                        | Summary                                                                                                                                                                                        | Status |
| ------- | -------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| S01-001 | major    | `src/lib/objkt.ts`                                          | Burn address constant differed from contract/tests (`tz1burnburnburnburnburnburjAYjjX` vs `tz1burnburnburnburnburnburnburjAYjjX`), which could miscompute burned editions/`availableEditions`. | fixed  |
| S01-002 | major    | `src/lib/factory.ts`, `src/app/burn/[campaign_id]/page.tsx` | `getRedeemsForUser()` called non-existent on-chain view `get_redeems`; catch returned `0`, making UI per-address remaining redeem calculation inaccurate.                                      | fixed  |
| S01-003 | major    | `src/lib/factory.ts`, `src/app/create/wizard/page.tsx`      | `createAndDeposit()` returned campaign id from pre-tx `get_next_campaign_id()`. Under concurrent creations this could return a wrong ID/redirect target.                                       | fixed  |
| S01-004 | minor    | `src/lib/factory.ts`                                        | Most wrappers did not guard missing `NEXT_PUBLIC_FACTORY_ADDRESS`; failures became opaque RPC/contract errors instead of deterministic config errors.                                          | fixed  |
| S01-005 | minor    | `docs/architecture/contracts/factory-spec.md`               | Spec was out of sync with implementation (e.g., `redeem(campaign_id)` vs `{campaign_id, quantity}`, old admin/recovery entrypoint names, old fee/view naming, stale storage summary).          | fixed  |
| S01-006 | minor    | `docs/architecture/contracts/factory-security.md`           | Security doc referenced old entrypoint names (`set_platform_wallet`, `withdraw_stuck_tokens`, `withdraw_excess_tez`) and stale error text (`INSUFFICIENT_CONTRACT_BALANCE`).                   | fixed  |
| S01-007 | minor    | `package.json`                                              | Script `contracts:compile:win` suggested SmartPy compile on Windows, conflicting with current project rule/known platform limitation (WSL required).                                           | fixed  |
| S01-008 | nit      | `contracts/src/factory.py`                                  | Contract header/comments contained Portuguese fragments; project convention requires English for docs/comments.                                                                                | fixed  |




## Checklist notes (Pass 1)


| Item                                                         | Result                                                                |
| ------------------------------------------------------------ | --------------------------------------------------------------------- |
| `BURN_ADDRESS` matches `objkt.ts`                            | **No** (S01-001)                                                      |
| `GRACE_PERIOD` contract vs UI helpers                        | **Yes** (`259200` in contract and `campaign-lifecycle.ts`)            |
| Redeem quantity cap                                          | **Yes** (`MAX_REDEEM_QUANTITY = 20` in contract and `redeem-math.ts`) |
| `reward_deposit % reward_amount == 0` enforcement            | **Yes**                                                               |
| `sp.amount == campaign.redeem_fee` enforcement               | **Yes**                                                               |
| `locked_tokens` composite key `(contract_address, token_id)` | **Yes**                                                               |
| `total_credits_outstanding` accounting                       | **Yes**                                                               |
| `sp.emit` coverage for key lifecycle events                  | **Yes** (`CampaignCreated`, `TokensBurned`, `Redeemed`, `Withdrawn`)  |
| Access control split creator/admin                           | **Yes**                                                               |
| Factory views/wrappers aligned                               | **No** (missing `get_redeems` view, S01-002)                          |
| Audit v2 resolved findings still present                     | **Mostly yes**; no regressions found in implemented fixes             |




## Recommended Pass 2 fixes (awaiting stakeholder approval)


| Priority | IDs              | Action                                                                                                                                                               |
| -------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0       | S01-001          | Unify burn address constant across contract-adjacent runtime/docs (`objkt.ts`, API docs/routes) to contract canonical value.                                         |
| P0       | S01-002          | Remove or replace `getRedeemsForUser()` view call: add proper on-chain view in contract (if desired) or compute from storage/query path without silent `0` fallback. |
| P1       | S01-003          | Return campaign ID from operation result strategy resilient to concurrency (e.g., parse event/storage post-confirmation instead of pre-read `next_campaign_id`).     |
| P2       | S01-004          | Add explicit `FACTORY_ADDRESS` guards in all read/write wrappers for deterministic configuration errors.                                                             |
| P2       | S01-005, S01-006 | Update factory docs/security docs to current entrypoints/views/signatures/errors and storage naming.                                                                 |
| P3       | S01-007, S01-008 | Remove/rename misleading Windows compile script and normalize remaining non-English comments.                                                                        |




## Commands run


| Command                                                                                                                                                                               | Result                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `wsl -d Ubuntu-24.04 -- bash -lc "cd /mnt/c/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts && SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_factory.py"`             | **pass** (exit 0)                                                      |
| `wsl -d Ubuntu-24.04 -- bash -lc "cd /mnt/c/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts && SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_fa2_transfer_compat.py"` | **pass** (exit 0; expected scenario log includes `missing entrypoint`) |
| `npm run test`                                                                                                                                                                        | **pass** (5 files, 51 tests)                                           |




## Pass 2 update (implemented)

Applied fixes:

- Unified burn-address usage to contract canonical value `tz1burnburnburnburnburnburnburjAYjjX` across Objkt client and related API/docs (`S01-001`).
- Replaced `getRedeemsForUser()` dependency on missing `get_redeems` view with direct `redeems` big_map read from contract storage (`S01-002`).
- Hardened campaign ID resolution in `createAndDeposit()`:
  - still reads `next_campaign_id` before tx for range bounds
  - resolves final ID post-confirmation by scanning recent created campaigns and matching creator + params
  - avoids blind pre-tx ID return under concurrent creates (`S01-003`).
- Added deterministic `NEXT_PUBLIC_FACTORY_ADDRESS` guard via `getFactoryAddress()` and applied to read/write wrappers (`S01-004`).
- Updated `factory-spec.md` to current entrypoints, fee semantics, storage names, and view names (`S01-005`).
- Updated `factory-security.md` to current admin/recovery entrypoints and lock-aware recovery behavior (`S01-006`).
- Updated `contracts:compile:win` script to explicitly block native-Windows SmartPy compile and direct users to WSL (`S01-007`).
- Standardized remaining Portuguese contract comments/header text to English (`S01-008`).

Pass 2 validation:


| Command         | Result                       |
| --------------- | ---------------------------- |
| `npm run test`  | **pass** (5 files, 51 tests) |
| `npm run build` | **pass**                     |




## Stakeholder approval (non-technical)

- [x] Decision/risk reviewed (no code review required)
- [x] Approved fix IDs for this pass: S01-001 to S01-008
- [x] Validation evidence accepted (`npm run test`, WSL contract tests, `npm run build`)
- [x] Ready for next session