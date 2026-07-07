# Session 01 — Contracts & factory.ts

## Objective

Verify that the on-chain Factory contract, its tests, deploy config, and `src/lib/factory.ts` are aligned. Confirm UI transaction builders send the same parameters the contract expects.

**Prerequisite:** Session 02 (API & security) may run first per master plan; this session does not depend on it.

## Scope (in)

| Path | Focus |
|------|-------|
| `contracts/src/factory.py` | Entrypoints, storage, constants, events |
| `contracts/tests/test_factory.py` | Coverage of production flows |
| `contracts/tests/test_fa2_transfer_compat.py` | FA2 transfer shape compatibility |
| `contracts/deploy/config.py` | Platform wallet, deploy defaults |
| `contracts/deploy/deploy_factory.py` | Compile/deploy script |
| `contracts/audit/audit_reportv2.md` | Cross-check v1 fixes still present |
| `src/lib/factory.ts` | Views, parsers, entrypoint wrappers |
| `src/lib/redeem-math.ts` | `MAX_REDEEM_QUANTITY` vs contract |
| `docs/architecture/contracts/factory-spec.md` | Spec ↔ implementation |

## Out of scope (out)

- Frontend pages and components (Sessions 03–05)
- API routes (Session 02)
- Deploy scripts in `scripts/` (Session 06)
- New contract features from `docs/updates/`

## Work mode

### Pass 1 — Audit only (no edits)

1. Read all files in scope.
2. Build a mapping table: contract entrypoint/view → `factory.ts` function → UI caller(s).
3. Flag mismatches in types, parameter order, mutez vs nat, option types.
4. Run contract tests in WSL and record result.
5. Write report to `findings/session-01-report.md`.

### Pass 2 — Fixes (stakeholder-approved items only)

Apply only findings approved at stakeholder level. Typical fixes: parser bugs, wrong fee amount, missing validation, doc updates in `factory-spec.md`.

### Pass 3 — Validation

```bash
# WSL Ubuntu (SmartPy)
cd contracts && SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_factory.py
cd contracts && SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_fa2_transfer_compat.py

# Windows / any
npm run test
```

Re-compile only if `factory.py` changed:

```bash
# WSL
cd contracts && SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_factory.py
```

## Detailed checklist

### Contract (`factory.py`)

- [ ] `BURN_ADDRESS` matches `src/lib/objkt.ts` burn address constant
- [ ] `GRACE_PERIOD` (3 days) matches `src/lib/campaign-lifecycle.ts`
- [ ] `burn_batch` limit (≤ 20) documented and enforced on UI if applicable
- [ ] `create_and_deposit`: `reward_deposit % reward_amount == 0` enforced
- [ ] `redeem`: `sp.amount == campaign.redeem_fee` per redeem
- [ ] `withdraw` / grace / community claim logic matches lifecycle helpers
- [ ] `locked_tokens` uses composite key `(contract, token_id)` — no double-count
- [ ] `total_credits_outstanding` tracking on burn and redeem
- [ ] `sp.emit` events documented for indexers
- [ ] Access control: creator-only vs platform-admin entrypoints

### Tests (`test_factory.py`)

- [ ] create → burn → redeem happy path
- [ ] campaign time window (start/end)
- [ ] withdraw after end + grace period
- [ ] community wallet claim after grace
- [ ] fee split rounding / dust to platform wallet
- [ ] closed campaign rejects further burn/redeem
- [ ] `burn_batch` at limit and over limit
- [ ] per-address and global redeem caps

### Deploy config

- [ ] `contracts/deploy/config.py` platform wallet aligns with deployed factory
- [ ] Compiled output in `contracts/output/` matches current source (if committed)

### `factory.ts`

- [ ] `FACTORY_ADDRESS` from `NEXT_PUBLIC_FACTORY_ADDRESS`
- [ ] `parseCampaign` / `num` / `optStr` handle Taquito Michelson shapes
- [ ] `createAndDeposit` params match contract `CreateAndDepositParams`
- [ ] `burn` / `burnBatch` / `redeem` build correct Michelson arguments
- [ ] Fee amounts sent as mutez where required
- [ ] `getFactoryWallets`, `getPlatformFee`, admin entrypoints typed correctly
- [ ] Errors thrown when factory address missing (no silent mainnet use)
- [ ] `any` usage in parsers — document or tighten types where feasible

### Cross-reference with docs

- [ ] `factory-spec.md` matches current entrypoint names and storage
- [ ] `factory-security.md` reflects audit v2 status
- [ ] `flow-ui-factory.md` flow still accurate

## Known signals to verify

- Audit v2 reports all critical/high/medium findings resolved — confirm no regressions.
- `package.json` has `contracts:compile:win` but SmartPy does not run on Windows — flag if misleading.

## Deliverables

1. **Report** `findings/session-01-report.md` with findings IDs `S01-001`, `S01-002`, …
2. **Mapping table** contract ↔ `factory.ts` ↔ UI (in report or appendix)
3. **Test output** from WSL contract tests
4. **Fix list** (Pass 2) with file-level diffs summary

## Exit criteria (do not advance without)

- [ ] Stakeholder approved Pass 1 report (decision/risk level)
- [ ] All **blocker** findings resolved or explicitly `wontfix` with rationale
- [ ] Contract tests pass in WSL (if contract or tests were touched)
- [ ] `npm run test` passes
- [ ] Master `README.md` status row for Session 01 updated
