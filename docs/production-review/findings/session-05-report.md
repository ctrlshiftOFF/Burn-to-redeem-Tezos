# Session 05 — Report

**Date:** 2026-07-07  
**Pass:** 1 (audit), 2 (fixes subset)  
**Reviewer:** agent  
**Branch:** `chore/production-review`

## Summary

Session 05 audited `/admin` and `/my-campaigns` for access gating, signer expectations, on-chain operation wiring, and creator/admin safety UX. Core role gating is correct (UI gate + contract enforcement), and admin/creator flows are functionally connected to the expected factory entrypoints. Pass 2 addressed the highest-risk UX gaps by adding explicit destructive confirmations to admin recovery operations and typed confirmation for irreversible creator burn-close mode.

## Admin action matrix (UI handler → factory wrapper → on-chain guard)


| Action                        | UI handler                         | Factory wrapper       | Required signer / on-chain guard                                                  |
| ----------------------------- | ---------------------------------- | --------------------- | --------------------------------------------------------------------------------- |
| Set platform fee              | `handleSetFee`                     | `setPlatformFee`      | `platform_wallet` (`NOT_ADMIN`)                                                   |
| Propose admin                 | `handleProposeAdmin`               | `proposeAdmin`        | `platform_wallet` (`NOT_ADMIN`)                                                   |
| Accept admin                  | `handleAcceptAdmin`                | `acceptAdmin`         | `pending_admin` (`NOT_PENDING_ADMIN`)                                             |
| Set community wallet          | `handleSetCommunityWallet`         | `setCommunityWallet`  | `platform_wallet` (`NOT_ADMIN`)                                                   |
| Set redeem split              | `handleSetRedeemFeeSplit`          | `setRedeemFeeSplit`   | `platform_wallet` (`NOT_ADMIN`, `SPLIT_MUST_SUM_1000`)                            |
| Set redeem default fee        | `handleSetRedeemFeeMin`            | `setRedeemFeeDefault` | `platform_wallet` (`NOT_ADMIN`)                                                   |
| Set platform-only split       | `handleSetRedeemPlatformOnlySplit` | `setDefaultFeeSplit`  | `platform_wallet` (`NOT_ADMIN`, `INVALID_PERCENT`)                                |
| Recover TEZ                   | `handleWithdrawExcess`             | `recoverTez`          | `platform_wallet` (`NOT_ADMIN`, `NO_EXCESS_TEZ`)                                  |
| Recover tokens                | `handleWithdrawStuckTokens`        | `recoverTokens`       | `platform_wallet` (`NOT_ADMIN`, `ZERO_AMOUNT`, `AMOUNT_EXCEEDS_UNLOCKED_BALANCE`) |
| Close campaign (creator page) | `handleWithdraw`                   | `withdrawForCampaign` | `campaign.creator` (`NOT_CREATOR`, `CAMPAIGN_ALREADY_CLOSED`)                     |




## Findings


| ID      | Severity | File                                                                    | Summary                                                                                                                                                                         | Status |
| ------- | -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| S05-001 | major    | `src/components/admin/admin-settings-tab.tsx`, `src/app/admin/page.tsx` | Destructive admin actions (`recover_tez`, `recover_tokens`) can be triggered without explicit confirmation step; one click can send assets irreversibly.                        | fixed  |
| S05-002 | major    | `src/app/my-campaigns/page.tsx`                                         | Creator close flow includes irreversible burn mode (`mode=2`) without explicit confirmation modal/phrase; accidental click risk is high.                                        | fixed  |
| S05-003 | minor    | `src/app/admin/page.tsx`, `src/components/admin/admin-settings-tab.tsx` | Several admin inputs are only loosely validated client-side (address and nat-like values), causing avoidable wallet pops/on-chain rejects instead of deterministic UI feedback. | open   |
| S05-004 | minor    | `src/lib/factory.ts`, `src/app/my-campaigns/page.tsx`                   | `getCampaignsByCreator()` fetches all campaigns then filters client-side; this grows linearly with campaign count and may degrade dashboard responsiveness.                     | open   |




## Checklist notes (Pass 1)


| Item                                                | Result                                         |
| --------------------------------------------------- | ---------------------------------------------- |
| `isAdmin` from on-chain wallets (`platform_wallet`) | **Yes**                                        |
| Not connected wallet gate                           | **Yes**                                        |
| Factory address missing gate                        | **Yes**                                        |
| Pending admin accept flow gate                      | **Yes**                                        |
| UI non-admin deny + on-chain authorization          | **Yes**                                        |
| Reliance on `NEXT_PUBLIC_PLATFORM_WALLET`           | **No** (no matches in `src/`)                  |
| Pending operation prevents double-submit            | **Yes** (`pendingOp` and `acceptLoading`)      |
| Errors surfaced to admin UI                         | **Yes** (`AdminErrorBanner` / gate error text) |
| Campaign list + status filters + links              | **Yes**                                        |
| `my-campaigns` filtered to connected creator        | **Yes**                                        |
| Explicit confirmation for destructive actions       | **Yes** (S05-001, S05-002 fixed)               |

## Pass 2 update (implemented subset)

Applied fixes:

- `S05-001` fixed:
  - Added explicit confirmation prompts before `recover_tez` and `recover_tokens` execution in `src/app/admin/page.tsx`.
  - Confirmation includes operation context (contract/token/destination for token recovery).
- `S05-002` fixed:
  - Added two-step irreversible confirmation for `mode=2` close in `src/app/my-campaigns/page.tsx`:
    - warning confirm dialog
    - typed phrase check (`BURN`)

Pass 2 validation:

| Command | Result |
|---------|--------|
| `npm run test` | **pass** (6 files, 62 tests) |
| `npm run build` | **pass** |
| `rg "window\\.confirm|window\\.prompt" src/app/admin/page.tsx src/app/my-campaigns/page.tsx` | **matches found** |




## Evidence



### S05-001 — explicit confirmation added for admin recover actions

- `handleWithdrawExcess()` and `handleWithdrawStuckTokens()` now require explicit user confirmation before wallet operation.



### S05-002 — irreversible close mode now guarded

- Burn-close mode now requires explicit warning acknowledgment plus typed `BURN` confirmation.



### S05-003 — client-side validation gaps

- `handleSetRedeemFeeSplit()` enforces only `sum===100`, not per-field range/nat checks.
- Address fields for `proposeAdmin` / `setCommunityWallet` are sent without pre-parse validation.
- Recover token fields accept numeric strings that can still violate on-chain nat/address constraints.



### S05-004 — linear fetch pattern in creator campaigns

- `getCampaignsByCreator()` calls `getCampaigns()` then filters by creator, resulting in full campaign scan for each load.



## Recommended Pass 2 fixes (awaiting stakeholder approval)


| Priority | IDs              | Action                                                                                                                                                                 |
| -------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1       | S05-003          | Add deterministic client-side validation helpers for Tezos addresses and nat-like inputs (non-negative integer bounds, split per-field range).                         |
| P2       | S05-004          | Introduce indexed creator query strategy (view/big_map index/API cache) or paginated fetch to avoid full-campaign scan for creator/admin lists.                        |




## Commands run


| Command | Result |
|---------|--------|
| `npm run test` | **pass** (6 files, 62 tests) |
| `npm run build` | **pass** |
| `npm run lint` | **fail** — interactive Next ESLint setup prompt (no `.eslintrc` configured) |
| `rg "NEXT_PUBLIC_PLATFORM_WALLET" src` | **no matches** |
| `rg "window\\.confirm|window\\.prompt" src/app/admin/page.tsx src/app/my-campaigns/page.tsx` | **matches found** |




## Manual test notes (admin + non-admin wallets)

- Not executed in this pass.
- Required before production sign-off:
  - Non-admin wallet denial path on `/admin`
  - Pending admin accept flow (`propose_admin` → `accept_admin`)
  - Destructive actions with new confirmation UX (after Pass 2)
  - Creator close modes (`to_creator`, `to_community`, `burn`) on target network



## Stakeholder approval (non-technical)

- [ ] Decision/risk reviewed (no code review required)
- [ ] Approved fix IDs for this pass: `S05-001`, `S05-002`
- [ ] Validation evidence accepted (`npm run test`, `npm run build`, session checks)
- [ ] Ready for next session