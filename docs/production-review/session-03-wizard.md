# Session 03 — Create wizard

## Objective

Audit the campaign creation wizard at `/create`: objkt data loading, client-side validation, alignment with contract `create_and_deposit` rules, transaction submission, and error handling.

## Scope (in)

| Path | Focus |
|------|-------|
| `src/app/create/wizard/page.tsx` | Main orchestrator, submit flow |
| `src/app/create/wizard/_components/step-*.tsx` | All wizard steps |
| `src/app/create/wizard/_constants/wizard-links.ts` | External links |
| `src/components/forms/shared-cards.tsx` | Collection/token cards |
| `src/lib/objkt.ts` | Collection and token fetching |
| `src/lib/fa2-rpc.ts` | RPC fallback when Objkt empty |
| `src/lib/factory.ts` | `createAndDeposit` only (deep dive in Session 01) |
| `src/lib/format-tez.ts` | Tez ↔ mutez in form inputs |
| `src/lib/simulation-scheme.ts` | Simulation vs on-chain branch |
| `src/context/tezos-context.tsx` | Wallet state used by wizard |

## Out of scope (out)

- Burn/redeem terminal UI (Session 04)
- Contract source changes (Session 01)
- API route implementation details (Session 02) — except how wizard calls APIs vs `objkt.ts` directly

## Work mode

### Pass 1 — Audit only

1. Map wizard steps and state machine (which step gates what).
2. Trace: load collections → select burn → select reward → limits → review → submit.
3. Compare every validation rule with `factory.py` `create_and_deposit` asserts.
4. Identify simulation path vs on-chain path.
5. Report to `findings/session-03-report.md`.

### Pass 2 — Fixes (stakeholder-approved only)

### Pass 3 — Validation

```bash
npm run lint
npm run test
npm run build
```

Manual test checklist (Shadownet, wallet connected):

- [ ] Load collections from objkt
- [ ] RPC fallback when Objkt returns no tokens (Shadownet)
- [ ] Burn token cannot be selected as reward
- [ ] Submit simulation → appears on home
- [ ] Submit on-chain → campaign id / link works

## Detailed checklist

### Step flow & UX

- [ ] All steps reachable and back navigation preserves state
- [ ] Loading and error states on each async fetch
- [ ] Empty states (no collections, no tokens) are clear
- [ ] Wallet not connected — appropriate gate before submit
- [ ] Review step shows accurate summary before signature

### Data loading

- [ ] `fetchAllUserCollections` / `fetchCollectionTokens` error handling
- [ ] Dedup collections by contract address
- [ ] Burn-address editions calculation matches API logic
- [ ] Images via `ipfsToHttp` / `pickImageUri` — broken URI fallback
- [ ] `isShadownet` + `fa2-rpc` fallback only when appropriate
- [ ] No unbounded parallel requests (performance)

### Validation vs contract

- [ ] `credits_per_redeem` > 0
- [ ] `reward_amount` > 0, `reward_deposit` > 0
- [ ] `reward_deposit % reward_amount === 0`
- [ ] Burn tokens: at least one, amounts > 0
- [ ] Burn and reward on allowed FA2 contracts
- [ ] `total_max` / `per_address_max` semantics (0 = unlimited if contract allows)
- [ ] `start_time` / `end_time` optional; timezone handling documented in UI
- [ ] `redeem_fee` within platform bounds
- [ ] Creator owns enough reward editions for deposit
- [ ] Platform fee (`getPlatformFee`) shown before submit

### Transaction submit

- [ ] `createAndDeposit` called with correct mutez amounts
- [ ] User sees tx confirm / wallet prompt
- [ ] Success: navigation or link to `/burn/[campaign_id]`
- [ ] Failure: actionable error (insufficient tez, rejected, etc.)
- [ ] `console.error` only — consider user-visible toast/message

### Simulation branch

- [ ] `saveSimulationScheme` does not overwrite without user intent
- [ ] Simulation data does not leak into on-chain flows
- [ ] Home page reads scheme correctly after wizard

### Code quality

- [ ] `page.tsx` size — acceptable or needs split (note only, no drive-by refactor)
- [ ] `catch (err: any)` — prefer `unknown` + type guard
- [ ] User-facing copy in English

## Deliverables

1. Report `findings/session-03-report.md` (IDs `S03-001`, …)
2. Validation matrix: UI rule ↔ contract assert
3. Manual test notes from Shadownet run

## Exit criteria

- [ ] Stakeholder reviewed report (decision/risk level)
- [ ] Blockers on wrong `create_and_deposit` params resolved
- [ ] Manual happy-path create tested on target network
- [ ] Master README updated
